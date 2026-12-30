import React, { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

type Pessoa = { id: string; nome: string; nivel?: string; ativo?: boolean; tem_acesso?: boolean; telefones?: string[]; atribuicao?: string };
type Acesso = { edita?: string | null; so_ve?: string | null };
type Funcao = Acesso & { codigo: string; nome: string; area: string; unidade: string | null; unidade_nome: string | null; pessoas: Pessoa[] };
type Grupo = { id: string; nome: string; tipo: string; missao: string };
type Inicio = { pessoa: { nome: string; admin: boolean } | null; grupos?: Grupo[]; funcoes?: (Acesso & { nome: string; unidade: string | null })[] };

const AREAS: Record<string, string> = { governo: "Governo", economica: "Econômica", apostolica: "Apostólica", formativa: "Formativa" };
const card = "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4";
const btn = "shrink-0 text-xs font-semibold px-3 py-2 rounded-lg border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 cursor-pointer disabled:opacity-50";
const input = "w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-3 text-sm";
const muted = "text-xs text-slate-500 dark:text-slate-400";

async function rpc(nome: string, args?: Record<string, unknown>): Promise<any> {
  const { data, error } = await supabase!.rpc(nome, args);
  if (error) throw new Error(error.message);
  return data;
}

function LinhaPessoa({ p, papel, children }: { p: Pessoa; papel?: string; children?: React.ReactNode; key?: React.Key }) {
  const [codigo, setCodigo] = useState("");
  const [erro, setErro] = useState("");
  const gerar = async () => {
    setErro("");
    try { setCodigo(await rpc("portal_codigo_pessoa", { p_pessoa: p.id })); }
    catch (e: any) { setErro(e.message); }
  };
  const detalhe = [papel, p.nivel, p.ativo === false ? "inativo" : "", p.tem_acesso ? "já tem acesso" : ""].filter(Boolean).join(" · ");
  return (
    <div className="py-3 border-t border-slate-100 dark:border-slate-800">
      <div className="flex justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium">{p.nome}</p>
          {detalhe && <p className={muted}>{detalhe}</p>}
          {p.telefones?.map(t => (
            <a key={t} className="block text-xs underline" href={`https://wa.me/55${t.replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer">{t}</a>
          ))}
          {children}
        </div>
        {!p.tem_acesso && p.ativo !== false && !codigo && <button className={btn} onClick={gerar}>Gerar código</button>}
      </div>
      {codigo && (
        <div className="mt-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 p-3">
          <p className="font-mono text-lg font-bold tracking-widest select-all">{codigo}</p>
          <p className={muted}>Envie só para {p.nome}. Vale 7 dias, uma vez.</p>
        </div>
      )}
      {erro && <p className="text-xs text-red-600 mt-1">{erro}</p>}
    </div>
  );
}

function Acessos({ a }: { a: Acesso }) {
  if (!a.edita && !a.so_ve) return null;
  return (
    <div className={`${muted} mt-1`}>
      {a.edita && <p><span className="font-semibold">Edita:</span> {a.edita}</p>}
      {a.so_ve && <p><span className="font-semibold">Só vê:</span> {a.so_ve}</p>}
    </div>
  );
}

function CartaoGrupo({ g }: { g: Grupo; key?: React.Key }) {
  const [dados, setDados] = useState<{ lideres: Pessoa[]; membros: Pessoa[] } | null>(null);
  const [erro, setErro] = useState("");
  const abrir = async (aberto: boolean) => {
    if (!aberto || dados) return;
    try { setDados(await rpc("portal_grupo", { p_unidade: g.id })); }
    catch (e: any) { setErro(e.message); }
  };
  const lideres = new Set(dados?.lideres.map(p => p.id));
  return (
    <details className={card} onToggle={e => abrir((e.currentTarget as HTMLDetailsElement).open)}>
      <summary className="cursor-pointer font-semibold text-sm">{g.nome}</summary>
      {erro && <p className="text-xs text-red-600">{erro}</p>}
      {dados && (
        <div className="mt-3">
          {dados.lideres.map(p => <LinhaPessoa key={p.id} p={p} papel={g.tipo === "celula" ? "Formador" : "Pastor"} />)}
          {!dados.lideres.length && <p className={muted}>Sem líder definido.</p>}
          <p className="font-semibold text-sm mt-3 mb-1">{dados.membros.length} membros</p>
          {dados.membros.filter(p => !lideres.has(p.id)).map(p => <LinhaPessoa key={p.id} p={p} />)}
        </div>
      )}
    </details>
  );
}

function CartaoFuncao({ f, recarregar }: { f: Funcao; recarregar: () => Promise<void>; key?: React.Key }) {
  const [texto, setTexto] = useState("");
  const [achados, setAchados] = useState<{ id: string; nome: string; grupo?: string }[]>([]);
  const [erro, setErro] = useState("");
  useEffect(() => {
    if (texto.trim().length < 3) { setAchados([]); return; }
    const espera = setTimeout(() => {
      rpc("portal_buscar", { p_texto: texto }).then(setAchados).catch(e => setErro(e.message));
    }, 400);
    return () => clearTimeout(espera);
  }, [texto]);
  const agir = async (nome: string, args: Record<string, unknown>) => {
    setErro("");
    try { await rpc(nome, args); setTexto(""); await recarregar(); }
    catch (e: any) { setErro(e.message); }
  };
  return (
    <details className="border-t border-slate-100 dark:border-slate-800 py-3">
      <summary className="cursor-pointer text-sm font-medium">
        {f.nome}{f.unidade_nome ? ` — ${f.unidade_nome}` : ""}
        <span className={`block ${muted}`}>{f.pessoas.map(p => p.nome.split(" ")[0]).join(", ") || "vago"}</span>
      </summary>
      <Acessos a={f} />
      {f.pessoas.map(p => (
        <LinhaPessoa key={p.atribuicao} p={p}>
          <button
            className="text-xs text-red-600 underline mt-1 cursor-pointer"
            onClick={() => window.confirm(`Remover ${p.nome} de ${f.nome}?`) && agir("portal_remover_funcao", { p_atribuicao: p.atribuicao })}
          >Remover da função</button>
        </LinhaPessoa>
      ))}
      <input className={`${input} mt-2`} placeholder="Buscar nome para nomear (3 letras)" value={texto} onChange={e => setTexto(e.target.value)} />
      {achados.map(p => (
        <div key={p.id} className="flex justify-between gap-3 py-2">
          <div><p className="text-sm">{p.nome}</p><p className={muted}>{p.grupo}</p></div>
          <button className={btn} onClick={() => agir("portal_nomear", { p_pessoa: p.id, p_funcao: f.codigo, p_unidade: f.unidade })}>Nomear</button>
        </div>
      ))}
      {erro && <p className="text-xs text-red-600">{erro}</p>}
    </details>
  );
}

/** modo "codigo": só aparece para quem ainda não tem cadastro. modo "equipe": grupos e funções abaixo. */
export default function MinhaArea({ modo }: { modo: "codigo" | "equipe" }) {
  const [inicio, setInicio] = useState<Inicio | null>(null);
  const [equipe, setEquipe] = useState<Funcao[]>([]);
  const [codigo, setCodigo] = useState("");
  const [erro, setErro] = useState("");

  const carregarEquipe = useCallback(async () => setEquipe(await rpc("portal_equipe")), []);

  useEffect(() => {
    if (!supabase) return;
    rpc("portal_inicio")
      .then(async (r: Inicio) => { setInicio(r); if (r.pessoa && modo === "equipe") await carregarEquipe(); })
      .catch(e => setErro(e.message));
  }, [modo, carregarEquipe]);

  const entrar = async () => {
    setErro("");
    try { await rpc("portal_usar_convite", { p_codigo: codigo }); window.location.reload(); }
    catch (e: any) { setErro(e.message); }
  };

  if (inicio && !inicio.pessoa) {
    return (
      <div className={`${card} max-w-md mx-auto w-full space-y-3`}>
        <p className="text-sm">Digite o código que o seu coordenador enviou.</p>
        <input className={`${input} uppercase font-mono tracking-widest`} maxLength={10} value={codigo} onChange={e => setCodigo(e.target.value)} />
        <button className={btn} onClick={entrar}>Confirmar</button>
        {erro && <p className="text-xs text-red-600">{erro}</p>}
      </div>
    );
  }
  if (modo === "codigo") return null;
  if (!inicio) return <p className={`text-center ${muted}`}>{erro || "Carregando..."}</p>;

  return (
    <div className="max-w-2xl mx-auto w-full space-y-3">
      <div className={card}>
        <p className="font-semibold">{inicio.pessoa!.nome}</p>
        {inicio.pessoa!.admin && <p className={muted}>Administrador</p>}
        {inicio.funcoes?.map((f, i) => (
          <div key={i} className="mt-2">
            <p className="text-sm font-medium">{f.nome}{f.unidade ? ` — ${f.unidade}` : ""}</p>
            <Acessos a={f} />
          </div>
        ))}
      </div>

      {[...new Set(inicio.grupos?.map(g => g.missao) ?? [])].map(missao => (
        <React.Fragment key={missao}>
          <h2 className="font-display font-bold text-lg pt-2">Células e grupos — Missão {missao.replace(/-[A-Z]{2}$/, "")}</h2>
          {[["celula", "Células"], ["grupo_oracao", "Grupos de oração"]].map(([tipo, titulo]) => {
            const lista = inicio.grupos!.filter(g => g.missao === missao && g.tipo === tipo);
            return lista.length ? (
              <details key={tipo} className={card}>
                <summary className="cursor-pointer font-semibold text-sm">{titulo} ({lista.length})</summary>
                <div className="space-y-2 mt-3">
                  {lista.map(g => <CartaoGrupo key={g.id} g={g} />)}
                </div>
              </details>
            ) : null;
          })}
        </React.Fragment>
      ))}

      {!!equipe.length && <h2 className="font-display font-bold text-lg pt-2">Minha equipe — Guarulhos</h2>}
      {Object.entries(AREAS).map(([area, titulo]) => {
        const itens = equipe.filter(f => f.area === area);
        return itens.length ? (
          <details key={area} className={card}>
            <summary className="cursor-pointer font-semibold text-sm">{titulo}</summary>
            {itens.map(f => <CartaoFuncao key={f.codigo + (f.unidade ?? "")} f={f} recarregar={carregarEquipe} />)}
          </details>
        ) : null;
      })}
      {erro && <p className="text-xs text-red-600">{erro}</p>}
    </div>
  );
}
