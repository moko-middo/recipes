import { useRef, useState } from 'react';
import { useApp } from '../context.tsx';
import { go } from '../router.ts';
import { contentOf } from '../lib/types.ts';
import { photoUrl, saveRecipe } from '../lib/store.ts';
import { squareThumb } from '../lib/image.ts';
import { illustrateImage } from '../lib/illustrate.ts';
import { saveErrorMessage } from '../lib/errors.ts';
import { CategoryBadge, IngredientTable, NutritionPanel, TopBar } from '../components/ui.tsx';
import { useVersion, versionOf, VersionToggle } from '../components/VersionToggle.tsx';
import { PlanBar, usePlanToggle } from '../components/PlanButton.tsx';

export function RecipeDetail({ id }: { id: string }) {
  const { recipes, canEdit, replace, toast } = useApp();
  const r = recipes.find((x) => x.id === id);
  const [viewing, setViewing] = useState<string | null>(null);
  const [busy, setBusy] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  /** イラストにした絵（保存前の確認用） */
  const [preview, setPreview] = useState<string | null>(null);
  const [version, setVersion] = useVersion();

  if (!r) return <NotFound />;
  const v = versionOf(r, version);

  // 写真はスマホの中でイラスト風にしてから見せる。元の写真はどこにも送らない
  const pickPhoto = async (files: FileList | null) => {
    const f = files?.[0];
    if (fileRef.current) fileRef.current.value = '';
    if (!f) return;
    setBusy('イラストにしています…');
    try {
      setPreview(await illustrateImage(f));
    } catch (e) {
      console.error(e);
      toast('この写真は読み込めませんでした');
    } finally {
      setBusy('');
    }
  };

  const savePreview = async () => {
    if (!preview) return;
    setBusy('保存中…');
    try {
      const saved = await saveRecipe(recipes, r, contentOf(r), `「${r.title}」にイラストを追加`, {
        addPhotos: [{ dataUrl: preview, thumbDataUrl: await squareThumb(preview) }],
      });
      replace(r.id, saved);
      setPreview(null);
      toast('イラストを追加しました');
    } catch (e) {
      console.error(e);
      toast(saveErrorMessage(e));
    } finally {
      setBusy('');
    }
  };

  const update = async (label: string, fn: () => ReturnType<typeof saveRecipe>) => {
    setBusy(label);
    try {
      replace(r.id, await fn());
      setViewing(null);
    } catch (e) {
      toast(saveErrorMessage(e));
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="page detail">
      <TopBar
        title={r.title}
        backTo=""
        right={
          canEdit && (
            <button className="icon-btn" aria-label="編集" onClick={() => go(`r/${r.id}/edit`)}>
              ✎
            </button>
          )
        }
      />

      {(r.photos.length > 0 || canEdit) && (
        <div className="gallery">
          {r.photos.map((p) => (
            <button key={p} className="gallery-item" onClick={() => setViewing(p)}>
              <img src={photoUrl(p)} alt="" />
            </button>
          ))}
          {canEdit && (
            <button className="gallery-add" onClick={() => fileRef.current?.click()} disabled={!!busy}>
              {busy || '🎨\n写真から\nイラストを追加'}
            </button>
          )}
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => pickPhoto(e.target.files)} />
        </div>
      )}

      <div className="detail-head">
        <CategoryBadge r={r} />
        <span className="servings">{r.servings}</span>
      </div>

      <VersionToggle r={r} value={version} onChange={setVersion} />

      <div className="actions">
        <button className="btn primary big" onClick={() => go(`r/${r.id}/cook`)}>
          🍳 作る（調理モード）
        </button>
        {canEdit && <PlanToggleButton r={r} version={version} />}
      </div>

      <section>
        <h2>材料</h2>
        <IngredientTable items={v.ingredients} />
      </section>

      <section>
        <h2>栄養（1人分）</h2>
        <NutritionPanel r={r} />
      </section>

      {v.sections.map((s, k) => (
        <section key={k}>
          <h2>{s.title || '手順'}</h2>
          <ol className="steps">
            {s.steps.map((st, n) => (
              <li key={n}>{st}</li>
            ))}
          </ol>
        </section>
      ))}

      {r.memo && (
        <section>
          <h2>メモ</h2>
          <p className="memo">{r.memo}</p>
        </section>
      )}

      {r.source && (
        <section>
          <h2>参考</h2>
          {r.source.split('\n').map((s, k) =>
            /^https?:\/\//.test(s) ? (
              <a key={k} href={s} target="_blank" rel="noreferrer" className="source">
                {s}
              </a>
            ) : (
              <p key={k} className="source">
                {s}
              </p>
            ),
          )}
        </section>
      )}

      <PlanBar />

      <div className="detail-foot">
        <button className="btn" onClick={() => go(`r/${r.id}/history`)}>
          🕘 変更の履歴
        </button>
      </div>

      {preview && (
        <div className="lightbox preview">
          <p className="preview-title">この絵で追加しますか？</p>
          <img src={preview} alt="イラストにした料理" />
          <p className="preview-note">元の写真はアップロードされません</p>
          <div className="lightbox-actions">
            <button className="btn primary" onClick={savePreview} disabled={!!busy}>
              {busy || 'この絵で追加'}
            </button>
            <button className="btn" onClick={() => setPreview(null)} disabled={!!busy}>
              やめる
            </button>
          </div>
        </div>
      )}

      {viewing && (
        <div className="lightbox" onClick={() => setViewing(null)}>
          <img src={photoUrl(viewing)} alt="" onClick={(e) => e.stopPropagation()} />
          <div className="lightbox-actions" onClick={(e) => e.stopPropagation()}>
            {canEdit && r.photos[0] !== viewing && (
              <button
                className="btn"
                disabled={!!busy}
                onClick={() =>
                  update('保存中…', () =>
                    saveRecipe(recipes, r, { ...contentOf(r), photos: [viewing, ...r.photos.filter((p) => p !== viewing)] }, `「${r.title}」の一覧の写真を変更`),
                  )
                }
              >
                一覧の写真にする
              </button>
            )}
            {canEdit && (
              <button
                className="btn danger"
                disabled={!!busy}
                onClick={() => {
                  if (!confirm('この写真を削除しますか？')) return;
                  update('削除中…', () => saveRecipe(recipes, r, contentOf(r), `「${r.title}」の写真を削除`, { removePhotos: [viewing] }));
                }}
              >
                削除
              </button>
            )}
            <button className="btn" onClick={() => setViewing(null)}>
              閉じる
            </button>
          </div>
          {busy && <p className="lightbox-busy">{busy}</p>}
        </div>
      )}
    </div>
  );
}

function PlanToggleButton({ r, version }: { r: Parameters<typeof usePlanToggle>[0]; version: ReturnType<typeof useVersion>[0] }) {
  const { inPlan, toggle } = usePlanToggle(r);
  return (
    <button className={`btn plan-toggle ${inPlan ? 'on' : ''}`} onClick={() => toggle(version)}>
      {inPlan ? '✓ 作る予定に入っています（外す）' : '🛒 作る予定に入れる'}
    </button>
  );
}

export function NotFound() {
  return (
    <div className="page">
      <TopBar title="見つかりません" backTo="" />
      <p className="empty">このレシピは見つかりませんでした。</p>
    </div>
  );
}
