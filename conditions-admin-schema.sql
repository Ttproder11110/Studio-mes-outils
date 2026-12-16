-- Migration compatible avec la table site_content déjà présente dans ton projet.
-- Elle conserve les colonnes conditions, privacy, news, upcoming et updated_by.
-- UUID administrateur : compte Supabase indiqué dans la page Administration.

-- La table existante utilise un identifiant booléen et des colonnes texte séparées.
-- On ajoute seulement intro, qui est le seul champ manquant dans cette structure.
ALTER TABLE public.site_content
ADD COLUMN IF NOT EXISTS intro text NOT NULL
DEFAULT 'Retrouve ici les informations et les dernières mises à jour de Studio Mes Outils.';

-- Si l'ancienne ligne unique utilisait FALSE, on la bascule vers TRUE
-- uniquement lorsqu'aucune ligne TRUE n'existe déjà, afin de garder ses textes.
UPDATE public.site_content
SET id = TRUE
WHERE id = FALSE
  AND NOT EXISTS (SELECT 1 FROM public.site_content WHERE id = TRUE);

ALTER TABLE public.site_content ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.site_content TO anon, authenticated;
GRANT INSERT, UPDATE ON public.site_content TO authenticated;

-- Remplace les anciennes règles de cette table pour garantir que seul ton UUID
-- peut créer ou modifier le contenu. Cela ne touche pas à public.user_data.
DO $$
DECLARE
  existing_policy record;
BEGIN
  FOR existing_policy IN
    SELECT policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'site_content'
  LOOP
    EXECUTE format(
      'DROP POLICY IF EXISTS %I ON public.site_content',
      existing_policy.policyname
    );
  END LOOP;
END
$$;

CREATE POLICY "Public can read site content"
ON public.site_content
FOR SELECT
TO anon, authenticated
USING (true);

CREATE POLICY "Only site admin can insert content"
ON public.site_content
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = '2ff5330e-77ef-44cb-8f5f-56a29cbb4ff6'::uuid);

CREATE POLICY "Only site admin can update content"
ON public.site_content
FOR UPDATE
TO authenticated
USING (auth.uid() = '2ff5330e-77ef-44cb-8f5f-56a29cbb4ff6'::uuid)
WITH CHECK (auth.uid() = '2ff5330e-77ef-44cb-8f5f-56a29cbb4ff6'::uuid);

-- Crée le contenu initial uniquement si la ligne id = TRUE n'existe pas encore.
INSERT INTO public.site_content
  (id, intro, conditions, privacy, news, upcoming)
SELECT
  TRUE,
  'Retrouve ici les informations et les dernières mises à jour de Studio Mes Outils.',
  'Bienvenue sur Studio Mes Outils. Utilise les outils du site de manière responsable et vérifie les résultats importants avant de t''y fier.',
  'Les informations que tu enregistres dans les outils peuvent être stockées dans ton navigateur. Si tu utilises la synchronisation, certaines données sont enregistrées dans le projet Supabase associé au site et liées à ton compte.',
  'Les nouveautés de Studio Mes Outils seront publiées ici.',
  'Les prochaines fonctionnalités de Studio Mes Outils seront annoncées ici.'
WHERE NOT EXISTS (
  SELECT 1 FROM public.site_content WHERE id = TRUE
);
