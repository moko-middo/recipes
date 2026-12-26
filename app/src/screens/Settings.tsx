import { useEffect, useState } from 'react';
import { useApp } from '../context.tsx';
import { checkToken, tokenProblemMessage, type TokenProblem } from '../lib/github.ts';
import { getToken, setToken } from '../lib/store.ts';
import { REPO } from '../repoConfig.ts';
import { TopBar } from '../components/ui.tsx';

export function Settings() {
  const { canEdit, setCanEdit, reload, toast } = useApp();
  const [input, setInput] = useState('');
  const [login, setLogin] = useState('');
  const [checking, setChecking] = useState(false);
  const [problem, setProblem] = useState<TokenProblem>(null);

  // 登録済みの鍵も、開くたびに本当に書き込めるか確かめる
  useEffect(() => {
    const t = getToken();
    if (t)
      checkToken(t)
        .then((r) => {
          setLogin(r.login);
          setProblem(r.problem);
        })
        .catch(() => setLogin(''));
  }, []);

  const register = async () => {
    const t = input.trim();
    if (!t) return;
    setChecking(true);
    setProblem(null);
    try {
      const r = await checkToken(t);
      setProblem(r.problem);
      if (r.problem) return;
      setToken(t);
      setLogin(r.login);
      setCanEdit(true);
      setInput('');
      toast('登録しました。編集できるようになりました');
    } catch {
      toast('鍵を確認できませんでした。貼り付け間違いがないか見てください');
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="page settings">
      <TopBar title="設定" backTo="" />

      <section>
        <h2>編集用の鍵</h2>
        {problem && (
          <div className="key-problem" role="alert">
            <b>この鍵では保存できません</b>
            <p>{tokenProblemMessage(problem)}</p>
            <p className="small">鍵の作り方は、リポジトリの README の「編集用の鍵を登録する」にあります。作り直したら、古い鍵を消してから新しい鍵を登録してください。</p>
          </div>
        )}
        {canEdit ? (
          <>
            <p>{problem ? 'この端末には鍵が登録されていますが、上の理由で保存できません' : 'この端末は編集できます'}{login && `（GitHub：${login}）`}。</p>
            <button
              className="btn small danger"
              onClick={() => {
                if (!confirm('この端末から鍵を消しますか？見るだけになります')) return;
                setToken(null);
                setCanEdit(false);
                setLogin('');
              }}
            >
              この端末から鍵を消す
            </button>
          </>
        ) : (
          <>
            <p className="muted small">
              見るだけなら鍵は不要です。編集・写真の追加・作る予定を使うには、GitHubで作った鍵を貼り付けます。作り方はリポジトリの README にあります（招待された人は作り方が少し違います）。
            </p>
            <div className="inline-form">
              <input type="password" placeholder="github_pat_…" value={input} onChange={(e) => setInput(e.target.value)} autoComplete="off" />
              <button className="btn primary" onClick={register} disabled={checking}>
                {checking ? '確認中…' : '登録'}
              </button>
            </div>
          </>
        )}
      </section>

      <section>
        <h2>最新の内容を読み込む</h2>
        <p className="muted small">ほかの端末で保存した内容は、1〜2分でここに反映されます。</p>
        <button
          className="btn"
          onClick={async () => {
            await reload();
            toast('読み込みました');
          }}
        >
          読み込み直す
        </button>
      </section>

      <section>
        <h2>レシピの置き場所</h2>
        <p className="muted small">
          レシピはGitHubのリポジトリにMarkdownファイルとして保存されています。
          <br />
          <a href={`https://github.com/${REPO.owner}/${REPO.name}`} target="_blank" rel="noreferrer">
            github.com/{REPO.owner}/{REPO.name}
          </a>
        </p>
      </section>
    </div>
  );
}
