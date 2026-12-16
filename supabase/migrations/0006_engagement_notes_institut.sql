-- AI Clinic — Engagement, demandes de l'Institut (notes de décembre 2026)
--
--   1. Le patient déplace ou annule lui-même ses rendez-vous, jamais à moins
--      de 24 h de ceux-ci.
--   2. Messagerie entre le patient et un soignant de son équipe. Jamais entre
--      soignants : la table elle-même ne permet pas de l'écrire.
--   3. Le patient crée son compte avec un lien envoyé au moment où son
--      rendez-vous d'HDJ est bloqué.
--
-- Mêmes règles de conception que 0003 à 0005 : fonctions security definer
-- avec search_path fixé, contrôles écrits « (...) is not true », réglages en
-- base et non dans le code.
--
-- CE QUI APPARTIENT AUX AUTRES ÉQUIPES est dans la partie 1, marqué BOUCHON :
-- les rendez-vous sont à Agenda, l'équipe de soins à Soins. Les cinq
-- fonctions shared.* ajoutées ici sont à leur faire valider.

set search_path = engagement, public;

-- ===========================================================================
-- 1. BOUCHONS : ce que nous demandons à Agenda et à Soins
-- ===========================================================================

alter table demo_shared.appointments
  add column if not exists duration_minutes integer not null default 60,
  add column if not exists cancel_reason    text,
  -- Horaire précédent, si le rendez-vous a été déplacé.
  add column if not exists moved_from       timestamptz,
  add column if not exists changed_by       text,
  add column if not exists changed_at       timestamptz;

-- BOUCHON. Propriétaire : équipe Agenda.
-- Mêmes clés qu'en 0002, plus ce qu'il faut pour afficher un changement.
create or replace function shared.appointments_for_patient(p_patient uuid)
returns jsonb
language sql
stable
security definer
set search_path = demo_shared, public
as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', a.id,
        'starts_at', a.starts_at,
        'kind', a.kind,
        'status', a.status,
        'practitioner', a.practitioner,
        'moved_from', a.moved_from,
        'changed_by', a.changed_by,
        'changed_at', a.changed_at
      )
      order by a.starts_at
    ),
    '[]'::jsonb
  )
  from demo_shared.appointments a
  where a.patient_id = p_patient;
$$;

-- BOUCHON. Propriétaire : équipe Agenda.
-- L'HDJ réunit plusieurs soignants à l'hôpital : il ne se déplace pas comme
-- une séance. Agenda remplacera ce test sur le libellé par un vrai type.
create or replace function shared.is_hdj(p_kind text)
returns boolean
language sql
immutable
as $$ select coalesce(p_kind ilike '%HDJ%', false) $$;

-- BOUCHON. Propriétaire : équipe Agenda.
-- Créneaux libres pour déplacer un rendez-vous avec le même soignant : jours
-- ouvrés, de 9 h à 18 h (cahier des charges, « Délais »), hors jours fériés à
-- date fixe. Les vraies disponibilités des soignants viendront d'Agenda.
create or replace function shared.available_slots(
  p_appointment uuid,
  p_after       timestamptz,
  p_days        integer default 28
)
returns setof timestamptz
language sql
stable
security definer
set search_path = demo_shared, public
as $$
  with a as (
    select * from demo_shared.appointments where id = p_appointment
  ),
  slots as (
    select (d + make_interval(hours => h)) at time zone 'Europe/Paris' as slot
    from a,
         generate_series(
           date_trunc('day', p_after at time zone 'Europe/Paris'),
           date_trunc('day', p_after at time zone 'Europe/Paris') + make_interval(days => p_days),
           interval '1 day') d,
         generate_series(9, 17) h
    where extract(isodow from d) < 6
      and to_char(d, 'MM-DD') not in
          ('01-01', '05-01', '05-08', '07-14', '08-15', '11-01', '11-11', '12-25')
      and h * 60 + a.duration_minutes <= 18 * 60
  )
  select s.slot
  from slots s, a
  where s.slot >= p_after
    and s.slot <> a.starts_at
    and not exists (
      select 1 from demo_shared.appointments b
      where b.id <> a.id
        and b.status = 'booked'
        and (b.practitioner = a.practitioner or b.patient_id = a.patient_id)
        and tstzrange(b.starts_at, b.starts_at + make_interval(mins => b.duration_minutes))
            && tstzrange(s.slot, s.slot + make_interval(mins => a.duration_minutes))
    )
  order by s.slot;
$$;

-- BOUCHON. Propriétaire : équipe Agenda.
-- Déplace un rendez-vous. Deux personnes qui visent le même créneau au même
-- moment passent l'une après l'autre (verrou par soignant) : la seconde est
-- refusée.
create or replace function shared.reschedule_appointment(
  p_appointment uuid,
  p_starts_at   timestamptz,
  p_by          text
)
returns void
language plpgsql
security definer
set search_path = demo_shared, public
as $$
declare
  v_a demo_shared.appointments;
begin
  select * into v_a from demo_shared.appointments where id = p_appointment for update;
  if not found or v_a.status <> 'booked' then
    raise exception 'Ce rendez-vous ne peut plus être modifié.' using errcode = 'P0001';
  end if;

  perform pg_advisory_xact_lock(hashtext('agenda:' || coalesce(v_a.practitioner, '')));

  if not exists (
    select 1 from shared.available_slots(p_appointment, now()) s where s = p_starts_at
  ) then
    raise exception 'Ce créneau n''est plus libre. Choisissez-en un autre.' using errcode = 'P0001';
  end if;

  update demo_shared.appointments
     set starts_at = p_starts_at, moved_from = v_a.starts_at,
         changed_by = p_by, changed_at = now()
   where id = p_appointment;
end;
$$;

-- BOUCHON. Propriétaire : équipe Agenda.
-- Annule un rendez-vous : il garde une trace et un motif, et libère le créneau.
create or replace function shared.cancel_appointment(
  p_appointment uuid,
  p_reason      text,
  p_by          text
)
returns void
language plpgsql
security definer
set search_path = demo_shared, public
as $$
begin
  update demo_shared.appointments
     set status = 'cancelled', cancel_reason = p_reason,
         changed_by = p_by, changed_at = now()
   where id = p_appointment and status = 'booked';
  if not found then
    raise exception 'Ce rendez-vous ne peut plus être modifié.' using errcode = 'P0001';
  end if;
end;
$$;

-- BOUCHON. Propriétaire : équipe Soins.
-- Qui compose l'équipe de soins d'un patient. Complète is_in_care_team, qui
-- ne répond que par oui ou non.
create or replace function shared.care_team(p_patient uuid)
returns table (professional_id uuid, role text)
language sql
stable
security definer
set search_path = demo_shared, public
as $$
  select c.professional_id, c.role
  from demo_shared.care_team c
  where c.patient_id = p_patient;
$$;

-- Ces fonctions ne contrôlent pas QUI appelle : elles ne sont donc jamais
-- exécutables par un utilisateur, seulement par nos fonctions plus bas.
revoke all on function shared.is_hdj(text)                                      from public;
revoke all on function shared.available_slots(uuid, timestamptz, integer)       from public;
revoke all on function shared.reschedule_appointment(uuid, timestamptz, text)   from public;
revoke all on function shared.cancel_appointment(uuid, text, text)              from public;
revoke all on function shared.care_team(uuid)                                   from public;

-- ===========================================================================
-- 2. Réglages de l'espace patient
-- ===========================================================================

create table if not exists engagement.portal_settings (
  id                  boolean primary key default true check (id),
  -- En dessous de ce délai, le patient ne déplace ni n'annule plus en ligne.
  change_notice_hours integer not null default 24 check (change_notice_hours between 0 and 720),
  -- Durée de vie minimale du lien de création de compte.
  invitation_days     integer not null default 14 check (invitation_days between 1 and 90)
);
insert into engagement.portal_settings default values on conflict do nothing;

alter table engagement.portal_settings enable row level security;
create policy portal_settings_read on engagement.portal_settings
  for select to authenticated using (true);
create policy portal_settings_admin on engagement.portal_settings
  for update to authenticated
  using (engagement.current_app_role() = 'admin')
  with check (engagement.current_app_role() = 'admin');
grant select, update on engagement.portal_settings to authenticated;

create or replace trigger portal_settings_audit
  after update on engagement.portal_settings
  for each row execute function engagement.audit_admin_change('rules_save');

-- ===========================================================================
-- 3. Rendez-vous : déplacer, annuler
-- ===========================================================================

-- Peut-on modifier ce rendez-vous en ligne ?
--   ok        oui
--   too_late  moins de 24 h avant : appeler l'accueil
--   contact   HDJ : se déplace avec l'accueil
--   null      passé ou déjà annulé, la question ne se pose pas
create or replace function engagement.appointment_change_state(p_appointment jsonb)
returns text
language sql
stable
security definer
set search_path = engagement, public
as $$
  select case
    when p_appointment ->> 'status' <> 'booked'
      or (p_appointment ->> 'starts_at')::timestamptz <= now() then null
    when shared.is_hdj(p_appointment ->> 'kind') then 'contact'
    when (p_appointment ->> 'starts_at')::timestamptz
         < now() + make_interval(hours => (select change_notice_hours from engagement.portal_settings))
      then 'too_late'
    else 'ok'
  end;
$$;

create or replace function engagement.my_appointments()
returns jsonb
language plpgsql
stable
security definer
set search_path = engagement, public
as $$
declare
  v_patient uuid := engagement.current_patient_id();
begin
  if v_patient is null then
    raise exception 'Accès refusé.' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(a || jsonb_build_object('change', engagement.appointment_change_state(a))
                     order by a ->> 'starts_at')
    from jsonb_array_elements(shared.appointments_for_patient(v_patient)) a
  ), '[]'::jsonb);
end;
$$;

-- Le rendez-vous appartient-il au patient connecté, et est-il encore
-- modifiable ? Sinon, une erreur lisible. Refait à chaque étape : l'écran a pu
-- rester ouvert pendant que les 24 h passaient.
create or replace function engagement.require_changeable(p_appointment uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = engagement, public
as $$
declare
  v_a     jsonb;
  v_state text;
begin
  select a into v_a
  from jsonb_array_elements(shared.appointments_for_patient(engagement.current_patient_id())) a
  where (a ->> 'id')::uuid = p_appointment;

  if v_a is null then
    raise exception 'Accès refusé.' using errcode = '42501';
  end if;

  v_state := engagement.appointment_change_state(v_a);
  if v_state = 'too_late' then
    raise exception 'Ce rendez-vous est dans moins de % heures : il ne peut plus être modifié en ligne. Appelez l''accueil de l''Institut.',
      (select change_notice_hours from engagement.portal_settings) using errcode = 'P0001';
  elsif v_state = 'contact' then
    raise exception 'L''HDJ se déplace avec l''accueil de l''Institut.' using errcode = 'P0001';
  elsif v_state is distinct from 'ok' then
    raise exception 'Ce rendez-vous ne peut plus être modifié.' using errcode = 'P0001';
  end if;
  return v_a;
end;
$$;

-- Créneaux proposés. Un créneau à moins de 24 h n'est pas proposé : le patient
-- ne pourrait plus en changer.
create or replace function engagement.my_appointment_slots(p_appointment uuid)
returns setof timestamptz
language plpgsql
stable
security definer
set search_path = engagement, public
as $$
begin
  perform engagement.require_changeable(p_appointment);
  return query
  select s from shared.available_slots(
    p_appointment,
    now() + make_interval(hours => (select change_notice_hours from engagement.portal_settings))) s;
end;
$$;

-- Prévient la coordination et garde une trace. Déplacer ou annuler en
-- prévenant est un signe de vie : le dernier contact est mis à jour.
create or replace function engagement.after_appointment_change(p_action text, p_before jsonb, p_to timestamptz)
returns void
language plpgsql
security definer
set search_path = engagement, public
as $$
declare
  v_patient uuid := engagement.current_patient_id();
  v_details jsonb := jsonb_build_object('appointment', p_before ->> 'id',
                                        'from', p_before ->> 'starts_at', 'to', p_to);
  v_member  record;
begin
  update engagement.followup_states
     set last_seen_at = now(), updated_at = now()
   where patient_id = v_patient;

  for v_member in
    select t.professional_id
    from shared.care_team(v_patient) t
    join engagement.profiles p on p.id = t.professional_id and p.is_active and p.role = 'coordinator'
  loop
    perform shared.send_notification(v_member.professional_id, p_action, v_details);
  end loop;

  insert into engagement.audit_log (actor_id, action, entity, entity_id, details)
  values (auth.uid(), p_action, 'appointment', p_before ->> 'id', v_details);
end;
$$;

create or replace function engagement.move_my_appointment(p_appointment uuid, p_starts_at timestamptz)
returns void
language plpgsql
security definer
set search_path = engagement, public
as $$
declare
  v_before jsonb := engagement.require_changeable(p_appointment);
begin
  if p_starts_at is null or p_starts_at
     < now() + make_interval(hours => (select change_notice_hours from engagement.portal_settings)) then
    raise exception 'Ce créneau n''est plus libre. Choisissez-en un autre.' using errcode = 'P0001';
  end if;
  perform shared.reschedule_appointment(p_appointment, p_starts_at, 'patient');
  perform engagement.after_appointment_change('appointment_moved', v_before, p_starts_at);
end;
$$;

create or replace function engagement.cancel_my_appointment(p_appointment uuid)
returns void
language plpgsql
security definer
set search_path = engagement, public
as $$
declare
  v_before jsonb := engagement.require_changeable(p_appointment);
begin
  perform shared.cancel_appointment(p_appointment, 'demande du patient', 'patient');
  perform engagement.after_appointment_change('appointment_cancelled', v_before, null);
end;
$$;

-- ===========================================================================
-- 4. Messagerie patient ↔ soignant
--
-- Une conversation = un patient et UN professionnel de son équipe. Elle n'est
-- lue que par eux deux. Un message vient du patient ou du professionnel : il
-- n'existe aucune façon d'enregistrer un message entre deux soignants.
-- ===========================================================================

create table if not exists engagement.messages (
  id              uuid primary key default gen_random_uuid(),
  patient_id      uuid not null,
  professional_id uuid not null references engagement.profiles (id),
  from_patient    boolean not null,
  body            text not null check (char_length(body) between 1 and 2000),
  sent_at         timestamptz not null default now(),
  read_at         timestamptz
);
create index if not exists messages_thread_idx
  on engagement.messages (patient_id, professional_id, sent_at desc);
create index if not exists messages_unread_idx
  on engagement.messages (patient_id, professional_id) where read_at is null;

alter table engagement.messages enable row level security;
create policy messages_read_patient on engagement.messages
  for select to authenticated
  using (patient_id = engagement.current_patient_id());
create policy messages_read_professional on engagement.messages
  for select to authenticated
  using (professional_id = auth.uid() and engagement.may_read_clinical(patient_id));
-- Aucune politique d'écriture : tout passe par send_message et open_thread.
grant select on engagement.messages to authenticated;

-- Ce professionnel peut-il échanger avec ce patient ? Compte actif, rôle
-- soignant ou coordinatrice, membre de l'équipe de soins.
create or replace function engagement.may_message(p_patient uuid, p_professional uuid)
returns boolean
language sql
stable
security definer
set search_path = engagement, public
as $$
  select exists (
    select 1 from engagement.profiles p
    where p.id = p_professional and p.is_active and p.role in ('coordinator', 'practitioner')
  ) and shared.is_in_care_team(p_professional, p_patient);
$$;

-- Liste des conversations.
--   Patient       : chaque membre de son équipe, plus les anciens échanges.
--   Professionnel : ses patients qui ont un compte.
-- « contact » est toujours l'autre : un professionnel pour le patient, un
-- patient (patient_id) pour le professionnel.
create or replace function engagement.message_threads()
returns table (
  contact_id   uuid,
  name         text,
  role         text,
  can_write    boolean,
  last_body    text,
  last_at      timestamptz,
  last_is_mine boolean,
  unread       integer
)
language plpgsql
stable
security definer
set search_path = engagement, public
as $$
declare
  v_me      uuid := auth.uid();
  v_role    engagement.app_role := engagement.current_app_role();
  v_patient uuid := engagement.current_patient_id();
begin
  if (v_role in ('patient', 'coordinator', 'practitioner')) is not true then
    raise exception 'Accès refusé.' using errcode = '42501';
  end if;

  return query
  with pairs as (
    select v_patient as pat, t.professional_id as pro
      from shared.care_team(v_patient) t
     where v_role = 'patient' and engagement.may_message(v_patient, t.professional_id)
    union
    select m.patient_id, m.professional_id from engagement.messages m
     where v_role = 'patient' and m.patient_id = v_patient
    union
    select p.patient_id, v_me from engagement.profiles p
     where v_role <> 'patient' and p.role = 'patient' and p.is_active and p.patient_id is not null
       and shared.is_in_care_team(v_me, p.patient_id)
  )
  select case when v_role = 'patient' then x.pro else x.pat end,
         case when v_role = 'patient' then pr.full_name
              else concat_ws(' ', shared.patient_info(x.pat) ->> 'first_name',
                                  shared.patient_info(x.pat) ->> 'last_name') end,
         case when v_role = 'patient'
              then (select t.role from shared.care_team(x.pat) t where t.professional_id = x.pro) end,
         engagement.may_message(x.pat, x.pro),
         l.body, l.sent_at,
         l.from_patient = (v_role = 'patient'),
         (select count(*)::int from engagement.messages m
           where m.patient_id = x.pat and m.professional_id = x.pro
             and m.read_at is null and m.from_patient <> (v_role = 'patient'))
  from pairs x
  join engagement.profiles pr on pr.id = x.pro
  left join lateral (
    select m.body, m.sent_at, m.from_patient from engagement.messages m
    where m.patient_id = x.pat and m.professional_id = x.pro
    order by m.sent_at desc limit 1
  ) l on true
  order by l.sent_at desc nulls last, 2;
end;
$$;

create or replace function engagement.unread_messages()
returns integer
language sql
stable
security definer
set search_path = engagement, public
as $$
  select count(*)::int from engagement.messages m
  where m.read_at is null
    and case engagement.current_app_role()
          when 'patient' then m.patient_id = engagement.current_patient_id() and not m.from_patient
          when 'secretary' then false
          when 'admin' then false
          else m.professional_id = auth.uid() and m.from_patient
               and shared.is_in_care_team(auth.uid(), m.patient_id)
        end;
$$;

-- Traduit « l'autre » en couple (patient, professionnel) et vérifie le droit.
create or replace function engagement.resolve_thread(p_contact uuid, out pat uuid, out pro uuid)
language plpgsql
stable
security definer
set search_path = engagement, public
as $$
declare
  v_role engagement.app_role := engagement.current_app_role();
begin
  if v_role = 'patient' then
    pat := engagement.current_patient_id();
    pro := p_contact;
    -- Le patient relit ses anciens échanges même si le soignant a quitté l'équipe.
    if (engagement.may_message(pat, pro) or exists (
          select 1 from engagement.messages m where m.patient_id = pat and m.professional_id = pro
        )) is not true then
      raise exception 'Accès refusé.' using errcode = '42501';
    end if;
  elsif v_role in ('coordinator', 'practitioner') then
    pat := p_contact;
    pro := auth.uid();
    if engagement.may_message(pat, pro) is not true then
      raise exception 'Accès refusé.' using errcode = '42501';
    end if;
  else
    raise exception 'Accès refusé.' using errcode = '42501';
  end if;
end;
$$;

-- Ouvre une conversation : les 200 derniers messages, et marque comme lus ceux
-- de l'autre. La lecture est journalisée quand elle apporte du nouveau, pas à
-- chaque rafraîchissement de l'écran.
create or replace function engagement.open_thread(p_contact uuid)
returns jsonb
language plpgsql
security definer
set search_path = engagement, public
as $$
declare
  v_t          record;
  v_is_patient boolean := engagement.current_app_role() = 'patient';
  v_new        integer;
begin
  select * into v_t from engagement.resolve_thread(p_contact);

  update engagement.messages
     set read_at = now()
   where patient_id = v_t.pat and professional_id = v_t.pro
     and read_at is null and from_patient <> v_is_patient;
  get diagnostics v_new = row_count;

  if v_new > 0 then
    insert into engagement.audit_log (actor_id, action, entity, entity_id, details)
    values (auth.uid(), 'read_messages', 'patient', v_t.pat::text, jsonb_build_object('count', v_new));
  end if;

  return jsonb_build_object(
    'contact_id', p_contact,
    'name', case when v_is_patient
                 then (select full_name from engagement.profiles where id = v_t.pro)
                 else concat_ws(' ', shared.patient_info(v_t.pat) ->> 'first_name',
                                     shared.patient_info(v_t.pat) ->> 'last_name') end,
    'role', case when v_is_patient
                 then (select t.role from shared.care_team(v_t.pat) t where t.professional_id = v_t.pro) end,
    'can_write', engagement.may_message(v_t.pat, v_t.pro),
    'newly_read', v_new,
    'messages', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', m.id, 'body', m.body, 'sent_at', m.sent_at, 'read_at', m.read_at,
               'mine', m.from_patient = v_is_patient)
             order by m.sent_at, m.id)
      from (select * from engagement.messages
             where patient_id = v_t.pat and professional_id = v_t.pro
             order by sent_at desc limit 200) m
    ), '[]'::jsonb));
end;
$$;

create or replace function engagement.send_message(p_contact uuid, p_body text)
returns uuid
language plpgsql
security definer
set search_path = engagement, public
as $$
declare
  v_t          record;
  v_is_patient boolean := engagement.current_app_role() = 'patient';
  v_body       text := btrim(coalesce(p_body, ''), E' \t\r\n');
  v_waiting    boolean;
  v_recipient  uuid;
  v_id         uuid;
begin
  select * into v_t from engagement.resolve_thread(p_contact);

  if engagement.may_message(v_t.pat, v_t.pro) is not true then
    raise exception 'Cette personne ne fait plus partie de votre équipe de soins.' using errcode = 'P0001';
  end if;
  if v_body = '' then
    raise exception 'Écrivez un message avant de l''envoyer.' using errcode = '22023';
  end if;
  if char_length(v_body) > 2000 then
    raise exception 'Le message dépasse 2000 caractères.' using errcode = '22023';
  end if;

  v_waiting := exists (
    select 1 from engagement.messages
    where patient_id = v_t.pat and professional_id = v_t.pro
      and read_at is null and from_patient = v_is_patient);

  insert into engagement.messages (patient_id, professional_id, from_patient, body)
  values (v_t.pat, v_t.pro, v_is_patient, v_body)
  returning id into v_id;

  -- Une seule notification tant que le destinataire n'a pas lu, et jamais le
  -- texte du message : il peut contenir une donnée de santé.
  v_recipient := case when v_is_patient then v_t.pro else engagement.patient_user_id(v_t.pat) end;
  if not v_waiting and v_recipient is not null then
    perform shared.send_notification(v_recipient, 'new_message');
  end if;

  insert into engagement.audit_log (actor_id, action, entity, entity_id)
  values (auth.uid(), 'send_message', 'patient', v_t.pat::text);

  return v_id;
end;
$$;

-- ===========================================================================
-- 5. Création du compte par le patient
--
-- HDJ bloqué → un lien personnel part au patient → il confirme sa date de
-- naissance et choisit son mot de passe → compte créé, rattaché à sa fiche.
--
-- Le lien contient un jeton tiré au hasard. La base n'en garde que
-- l'empreinte : lire cette table ne permet pas d'ouvrir un compte. Il ne sert
-- qu'une fois, expire, et se bloque après cinq dates de naissance fausses.
-- ===========================================================================

create table if not exists engagement.account_invitations (
  id              uuid primary key default gen_random_uuid(),
  patient_id      uuid not null,
  appointment_id  uuid,
  token_hash      text not null unique,
  created_at      timestamptz not null default now(),
  created_by      uuid,
  expires_at      timestamptz not null,
  failed_attempts integer not null default 0,
  used_at         timestamptz,
  revoked_at      timestamptz
);
-- Un seul lien valable à la fois par patient.
create unique index if not exists account_invitations_open_idx
  on engagement.account_invitations (patient_id) where used_at is null and revoked_at is null;

-- Ni droit ni politique : seules les fonctions ci-dessous y accèdent.
alter table engagement.account_invitations enable row level security;

-- Empreinte d'un jeton (fonctions du cœur de PostgreSQL, sans extension).
create or replace function engagement.token_hash(p_token text)
returns text
language sql
immutable
as $$ select encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex') $$;

-- Interne. Remplace le lien précédent et confie l'envoi au binôme
-- d'intégration. Le patient n'a pas encore de compte : le destinataire est sa
-- fiche patient. Renvoie NULL s'il a déjà un compte.
create or replace function engagement.create_invitation(p_patient uuid, p_appointment uuid default null)
returns text
language plpgsql
security definer
set search_path = engagement, public
as $$
declare
  v_token   text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  v_info    jsonb := shared.patient_info(p_patient);
  v_hdj     timestamptz;
  v_expires timestamptz;
begin
  if v_info is null then
    raise exception 'Patient introuvable.' using errcode = 'P0001';
  end if;
  if exists (select 1 from engagement.profiles where patient_id = p_patient) then
    return null;
  end if;

  perform pg_advisory_xact_lock(hashtext('invitation:' || p_patient::text));

  select min((a ->> 'starts_at')::timestamptz) into v_hdj
  from jsonb_array_elements(shared.appointments_for_patient(p_patient)) a
  where a ->> 'status' = 'booked' and shared.is_hdj(a ->> 'kind')
    and (a ->> 'starts_at')::timestamptz > now();

  -- Valable au moins jusqu'au lendemain de l'HDJ.
  v_expires := greatest(
    now() + make_interval(days => (select invitation_days from engagement.portal_settings)),
    v_hdj + interval '1 day');

  update engagement.account_invitations
     set revoked_at = now()
   where patient_id = p_patient and used_at is null and revoked_at is null;

  insert into engagement.account_invitations
    (patient_id, appointment_id, token_hash, created_by, expires_at)
  values (p_patient, p_appointment, engagement.token_hash(v_token), auth.uid(), v_expires);

  -- À effacer par le binôme d'intégration une fois le message parti.
  perform shared.send_notification(p_patient, 'account_invitation', jsonb_build_object(
    'token', v_token, 'expires_at', v_expires, 'appointment_at', v_hdj,
    'email', v_info ->> 'email', 'phone', v_info ->> 'phone'));

  insert into engagement.audit_log (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'send_invitation', 'patient', p_patient::text,
          jsonb_build_object('automatic', p_appointment is not null));
  return v_token;
end;
$$;

-- Propriétaire : Engagement. À appeler par Agenda quand un HDJ est bloqué.
-- Vrai si un lien est parti, faux si le patient a déjà un compte.
create or replace function shared.invite_patient(p_patient uuid, p_appointment uuid default null)
returns boolean
language plpgsql
security definer
set search_path = engagement, public
as $$
begin
  if not engagement.is_service_context()
     and (engagement.current_app_role() in ('secretary', 'coordinator', 'admin')) is not true then
    raise exception 'Accès refusé.' using errcode = '42501';
  end if;
  return engagement.create_invitation(p_patient, p_appointment) is not null;
end;
$$;

-- BOUCHON. À l'intégration, Agenda appellera shared.invite_patient au moment
-- de la réservation et ce déclencheur disparaîtra avec demo_shared.
create or replace function demo_shared.invite_on_hdj()
returns trigger
language plpgsql
security definer
set search_path = engagement, public
as $$
begin
  if new.status = 'booked' and new.starts_at > now() and shared.is_hdj(new.kind) then
    perform engagement.create_invitation(new.patient_id, new.id);
  end if;
  return null;
end;
$$;
create or replace trigger appointments_invite_on_hdj
  after insert on demo_shared.appointments
  for each row execute function demo_shared.invite_on_hdj();

-- Renvoi d'un lien par l'accueil ou l'administration. Le jeton est rendu au
-- serveur de l'application, qui ne l'affiche qu'en mode local.
create or replace function engagement.send_invitation(p_patient uuid)
returns text
language plpgsql
security definer
set search_path = engagement, public
as $$
declare
  v_token text;
begin
  if (engagement.current_app_role() in ('secretary', 'admin')) is not true then
    raise exception 'Accès refusé.' using errcode = '42501';
  end if;
  v_token := engagement.create_invitation(p_patient);
  if v_token is null then
    raise exception 'Ce patient a déjà un compte.' using errcode = 'P0001';
  end if;
  return v_token;
end;
$$;

-- État des comptes patients, pour l'accueil et l'administration. Données
-- administratives seulement : ni étape du parcours, ni questionnaire.
create or replace function engagement.patient_accounts()
returns table (
  patient_id uuid,
  first_name text,
  last_name  text,
  email      text,
  hdj_at     timestamptz,
  status     text,
  sent_at    timestamptz,
  expires_at timestamptz
)
language plpgsql
stable
security definer
set search_path = engagement, public
as $$
begin
  if (engagement.current_app_role() in ('secretary', 'admin')) is not true then
    raise exception 'Accès refusé.' using errcode = '42501';
  end if;

  return query
  with known as (
    select i.patient_id as pid from engagement.account_invitations i
    union
    select f.patient_id from engagement.followup_states f
     where shared.pathway_summary(f.patient_id) is not null
  )
  select k.pid,
         shared.patient_info(k.pid) ->> 'first_name',
         shared.patient_info(k.pid) ->> 'last_name',
         shared.patient_info(k.pid) ->> 'email',
         (select min((a ->> 'starts_at')::timestamptz)
            from jsonb_array_elements(shared.appointments_for_patient(k.pid)) a
           where a ->> 'status' = 'booked' and shared.is_hdj(a ->> 'kind')
             and (a ->> 'starts_at')::timestamptz > now()),
         case
           when exists (select 1 from engagement.profiles p where p.patient_id = k.pid) then 'active'
           when i.id is null then 'none'
           when i.revoked_at is not null then 'blocked'
           when i.expires_at <= now() then 'expired'
           else 'sent'
         end,
         i.created_at,
         i.expires_at
  from known k
  left join lateral (
    select * from engagement.account_invitations x
    where x.patient_id = k.pid order by x.created_at desc limit 1
  ) i on true
  where shared.patient_info(k.pid) is not null;
end;
$$;

-- Les deux fonctions suivantes sont appelées par un visiteur SANS compte. Elles
-- ne sont exécutables par aucun rôle d'API : seul le serveur de l'application
-- les appelle.

create or replace function engagement.check_invitation(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = engagement, public
as $$
declare
  v_i engagement.account_invitations;
begin
  select * into v_i from engagement.account_invitations
  where token_hash = engagement.token_hash(p_token);

  if not found then return jsonb_build_object('status', 'unknown'); end if;
  if v_i.used_at is not null
     or exists (select 1 from engagement.profiles where patient_id = v_i.patient_id) then
    return jsonb_build_object('status', 'used');
  end if;
  if v_i.revoked_at is not null then return jsonb_build_object('status', 'revoked'); end if;
  if v_i.expires_at <= now() then return jsonb_build_object('status', 'expired'); end if;

  return jsonb_build_object('status', 'valid',
                            'email', shared.patient_info(v_i.patient_id) ->> 'email');
end;
$$;

-- Répond toujours par un statut, sans lever d'erreur : une erreur annulerait
-- le comptage des essais.
create or replace function engagement.activate_account(
  p_token      text,
  p_birth_date date,
  p_email      text,
  p_password   text
)
returns jsonb
language plpgsql
security definer
-- Sur Supabase, pgcrypto vit dans le schéma « extensions ».
set search_path = engagement, public, extensions
as $$
declare
  v_i     engagement.account_invitations;
  v_state text;
  v_info  jsonb;
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_user  uuid := gen_random_uuid();
begin
  -- Deux envois simultanés du même lien passent l'un après l'autre.
  select * into v_i from engagement.account_invitations
  where token_hash = engagement.token_hash(p_token) for update;

  v_state := engagement.check_invitation(p_token) ->> 'status';
  if v_state <> 'valid' then
    return jsonb_build_object('status', v_state);
  end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(v_email) > 254 then
    return jsonb_build_object('status', 'bad_email');
  end if;
  if char_length(coalesce(p_password, '')) < 12 or octet_length(p_password) > 72 then
    return jsonb_build_object('status', 'bad_password');
  end if;

  v_info := shared.patient_info(v_i.patient_id);
  if v_info ->> 'date_of_birth' is null then
    return jsonb_build_object('status', 'no_birth_date');
  end if;
  if (v_info ->> 'date_of_birth')::date is distinct from p_birth_date then
    update engagement.account_invitations
       set failed_attempts = failed_attempts + 1,
           revoked_at = case when failed_attempts + 1 >= 5 then now() end
     where id = v_i.id
    returning * into v_i;
    return jsonb_build_object(
      'status', case when v_i.revoked_at is null then 'bad_birth_date' else 'revoked' end);
  end if;

  if exists (select 1 from auth.users u where lower(u.email) = v_email) then
    return jsonb_build_object('status', 'email_taken');
  end if;

  -- Le déclencheur de 0001 crée le profil. Rôle et fiche viennent de
  -- l'invitation, jamais du navigateur.
  insert into auth.users (id, email, encrypted_password, raw_user_meta_data)
  values (v_user, v_email, crypt(p_password, gen_salt('bf', 10)), jsonb_build_object(
    'full_name', concat_ws(' ', v_info ->> 'first_name', v_info ->> 'last_name'),
    'role', 'patient',
    'patient_id', v_i.patient_id));

  update engagement.account_invitations set used_at = now() where id = v_i.id;

  insert into engagement.audit_log (actor_id, action, entity, entity_id)
  values (v_user, 'activate_account', 'patient', v_i.patient_id::text);

  return jsonb_build_object('status', 'created', 'user_id', v_user);
exception when unique_violation then
  return jsonb_build_object('status', 'email_taken');
end;
$$;

-- ===========================================================================
-- 6. Droits d'exécution
-- ===========================================================================

revoke all on function engagement.appointment_change_state(jsonb)                    from public;
revoke all on function engagement.require_changeable(uuid)                           from public;
revoke all on function engagement.after_appointment_change(text, jsonb, timestamptz) from public;
revoke all on function engagement.may_message(uuid, uuid)                            from public;
revoke all on function engagement.resolve_thread(uuid)                               from public;
revoke all on function engagement.token_hash(text)                                   from public;
revoke all on function engagement.create_invitation(uuid, uuid)                      from public;
revoke all on function engagement.check_invitation(text)                             from public;
revoke all on function engagement.activate_account(text, date, text, text)           from public;
revoke all on function demo_shared.invite_on_hdj()                                   from public;

revoke all on function engagement.my_appointments()                                  from public;
revoke all on function engagement.my_appointment_slots(uuid)                         from public;
revoke all on function engagement.move_my_appointment(uuid, timestamptz)             from public;
revoke all on function engagement.cancel_my_appointment(uuid)                        from public;
revoke all on function engagement.message_threads()                                  from public;
revoke all on function engagement.unread_messages()                                  from public;
revoke all on function engagement.open_thread(uuid)                                  from public;
revoke all on function engagement.send_message(uuid, text)                           from public;
revoke all on function engagement.send_invitation(uuid)                              from public;
revoke all on function engagement.patient_accounts()                                 from public;
revoke all on function shared.invite_patient(uuid, uuid)                             from public;

grant execute on function
  engagement.my_appointments(),
  engagement.my_appointment_slots(uuid),
  engagement.move_my_appointment(uuid, timestamptz),
  engagement.cancel_my_appointment(uuid),
  engagement.message_threads(),
  engagement.unread_messages(),
  engagement.open_thread(uuid),
  engagement.send_message(uuid, text),
  engagement.send_invitation(uuid),
  engagement.patient_accounts(),
  shared.invite_patient(uuid, uuid)
to authenticated;
