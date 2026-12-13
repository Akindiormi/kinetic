-- Distinguish Pro Shop product enquiries from free-trial and general enquiries.
-- Apply after 202612130016_public_lead_capture.sql.
alter table public.public_leads
  drop constraint if exists public_leads_request_type_check;

alter table public.public_leads
  add constraint public_leads_request_type_check
  check (request_type in ('free_trial','general_enquiry','product_enquiry'));
