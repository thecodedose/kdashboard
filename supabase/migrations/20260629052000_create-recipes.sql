CREATE TABLE IF NOT EXISTS recipes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL UNIQUE CHECK (length(trim(title)) > 0),
  photo_url TEXT,
  photo_key TEXT,
  total_calories NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (total_calories >= 0),
  carbs_g NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (carbs_g >= 0),
  fat_g NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (fat_g >= 0),
  protein_g NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (protein_g >= 0),
  instructions TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS recipe_ingredients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipe_id UUID NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  amount TEXT NOT NULL CHECK (length(trim(amount)) > 0),
  calories NUMERIC(10, 2) CHECK (calories IS NULL OR calories >= 0),
  sort_order INTEGER NOT NULL CHECK (sort_order > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT recipe_ingredients_recipe_sort_key UNIQUE (recipe_id, sort_order)
);

CREATE INDEX IF NOT EXISTS recipe_ingredients_recipe_sort_idx
  ON recipe_ingredients (recipe_id, sort_order);

DROP TRIGGER IF EXISTS recipes_updated_at ON recipes;
CREATE TRIGGER recipes_updated_at
  BEFORE UPDATE ON recipes
  FOR EACH ROW
  EXECUTE FUNCTION public.kindle_updated_at();

DROP TRIGGER IF EXISTS recipe_ingredients_updated_at ON recipe_ingredients;
CREATE TRIGGER recipe_ingredients_updated_at
  BEFORE UPDATE ON recipe_ingredients
  FOR EACH ROW
  EXECUTE FUNCTION public.kindle_updated_at();


ALTER TABLE public.recipes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.recipes FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.recipes TO service_role;

ALTER TABLE public.recipe_ingredients ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.recipe_ingredients FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.recipe_ingredients TO service_role;
