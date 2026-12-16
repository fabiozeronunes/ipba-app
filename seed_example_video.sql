-- ==============================================================
-- VÍDEO DE EXEMPLO NA HOME
-- Rodar este bloco no SQL Editor do Supabase
--
-- Insere 1 culto com vídeo do YouTube (ID verificado: FH-ImSBEcK8).
-- Idempotente: não duplica se rodar de novo.
-- ==============================================================

insert into worship_services (title, date, type, video_url, description)
select
  'Culto de Exemplo - Louvor',
  now(),
  'gravado',
  'https://www.youtube.com/watch?v=FH-ImSBEcK8',
  'Vídeo de exemplo para testar a tela Home.'
where not exists (
  select 1 from worship_services
  where video_url like '%FH-ImSBEcK8%'
);
