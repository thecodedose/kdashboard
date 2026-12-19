DELETE FROM recipe_ingredients
WHERE recipe_id = (SELECT id FROM recipes WHERE title = 'Sample Breakfast Bowl');

WITH recipe AS (
  INSERT INTO recipes (
    id,
    title,
    total_calories,
    carbs_g,
    fat_g,
    protein_g,
    instructions
  )
  VALUES (
    'f4bf38e0-156f-466a-a459-52006d29d170',
    'Sample Breakfast Bowl',
    360,
    48,
    8,
    24,
    'Assemble fruit, yogurt, oats, seeds, and a crunchy topping in a bowl.'
  )
  ON CONFLICT (title) DO UPDATE
  SET total_calories = EXCLUDED.total_calories,
      carbs_g = EXCLUDED.carbs_g,
      fat_g = EXCLUDED.fat_g,
      protein_g = EXCLUDED.protein_g,
      instructions = EXCLUDED.instructions
  RETURNING id
)
INSERT INTO recipe_ingredients (recipe_id, name, amount, calories, sort_order)
SELECT recipe.id, ingredient.name, ingredient.amount, ingredient.calories, ingredient.sort_order
FROM recipe
CROSS JOIN (
  VALUES
    ('Fruit', '100 g', 60, 1),
    ('Yogurt', '200 g', 140, 2),
    ('Oats', '20 g', 76, 3),
    ('Seeds', '1 tsp', 34, 4),
    ('Crunchy topping', '10 g', 50, 5)
) AS ingredient(name, amount, calories, sort_order);
