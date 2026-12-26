import { servingsCount, type RecipeContent } from './types.ts';

/** 栄養素に関係しない材料 */
const NO_NUTRITION = /^(水|お湯|湯|熱湯|氷|ひたひた)(（.*）|\(.*\))?$/;

/** 保存するときの栄養素の扱い：数値を直したら目安の注意を消し、分量だけ変えたら注意を付ける */
export function withNutritionStatus(prev: RecipeContent | undefined, next: RecipeContent): RecipeContent {
  if (!prev || !next.nutrition) return { ...next, nutritionStale: next.nutrition ? next.nutritionStale : false };
  const nutritionEdited = JSON.stringify(prev.nutrition) !== JSON.stringify(next.nutrition);
  if (nutritionEdited) return { ...next, nutritionStale: false };
  // 水やお湯の量は栄養素に関係しないので、変えても目安の注意は付けない
  const counted = (list: RecipeContent['ingredients']) => JSON.stringify(list.filter((i) => !NO_NUTRITION.test(i.name.trim())));
  const amountsChanged = counted(prev.ingredients) !== counted(next.ingredients) || servingsCount(prev.servings) !== servingsCount(next.servings);
  return amountsChanged ? { ...next, nutritionStale: true } : next;
}
