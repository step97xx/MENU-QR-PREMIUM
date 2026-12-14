ALTER TABLE public.restaurants
ADD COLUMN IF NOT EXISTS menu_backgrounds JSONB NOT NULL DEFAULT '{}'::jsonb;

-- Preserve any previously uploaded background as a customizable style background.
UPDATE public.restaurants
SET menu_backgrounds = jsonb_build_object(
  CASE
    WHEN COALESCE(menu_layout, 'luxury') = 'luxury' THEN 'luxury_custom'
    ELSE menu_layout
  END,
  background_url
),
menu_layout = CASE
  WHEN COALESCE(menu_layout, 'luxury') = 'luxury' THEN 'luxury_custom'
  ELSE menu_layout
END
WHERE background_url IS NOT NULL
  AND (menu_backgrounds IS NULL OR menu_backgrounds = '{}'::jsonb);
