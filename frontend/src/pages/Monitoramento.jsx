import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
    Activity,
    AlertTriangle,
    ArrowLeft,
    CheckCircle2,
    Clock,
    Database,
    RefreshCw,
    ShieldAlert,
    Sparkles,
    XCircle,
} from 'lucide-react';
import { obterSaudeCrawlersApi } from '../services/api';
import { estaAutenticadoCorretor } from '../utils/authCorretor';

const formatarDataHora = (iso) => {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
};

const BadgeStatus = ({ status }) => {
    if (status === 'falha') {
        return (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-800 border border-rose-200">
                <XCircle size={12} />
                <span>Falha</span>
            </span>
        );
    }
    if (status === 'alerta') {
        return (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                <AlertTriangle size={12} />
                <span>Alerta</span>
            </span>
        );
    }
    return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
            <CheckCircle2 size={12} />
            <span>Saudável</span>
        </span>
    );
};

const unificarFontes = (fontesBanco = [], ultimaExecucao = null) => {
    const mapaExec = new Map();
    for (const c of ultimaExecucao?.crawlers || []) {
        if (c.source) {
            mapaExec.set(c.source.toLowerCase(), c);
        }
    }

    const linhas = [];
    const fontesVistas = new Set();

    for (const fb of fontesBanco) {
        const chave = (fb.crawler_source || fb.imobiliaria || '').toLowerCase();
        const exec = mapaExec.get(chave);
        fontesVistas.add(chave);

        const statusFinal = exec?.status || fb.status_inferido || 'ok';
        let motivo = exec?.motivo || '';
        if (!motivo && fb.status_inferido === 'falha') {
            motivo = fb.dias_sem_atualizar !== null
                ? `Sem atualização há ${fb.dias_sem_atualizar} dias`
                : 'Nenhum imóvel ativo no banco';
        } else if (!motivo && fb.status_inferido === 'alerta') {
            motivo = `Última atualização há ${fb.dias_sem_atualizar} dias`;
        }

        linhas.push({
            nome: fb.imobiliaria || exec?.source || 'Desconhecida',
            source: fb.crawler_source || exec?.source || '',
            status: statusFinal,
            ativosBanco: fb.ativos ?? 0,
            inativosBanco: fb.inativos ?? 0,
            capturadosUltima: exec?.total ?? null,
            tempoUltima: exec?.tempo ?? null,
            ultimaAtualizacao: fb.ultima_atualizacao,
            diasSemAtualizar: fb.dias_sem_atualizar,
            motivo,
        });
    }

    for (const [chave, exec] of mapaExec.entries()) {
        if (fontesVistas.has(chave)) continue;
        linhas.push({
            nome: exec.source,
            source: exec.source,
            status: exec.status || 'falha',
            ativosBanco: exec.ativos_no_banco ?? 0,
            inativosBanco: 0,
            capturadosUltima: exec.total ?? 0,
            tempoUltima: exec.tempo ?? 0,
            ultimaAtualizacao: null,
            diasSemAtualizar: null,
            motivo: exec.motivo || 'Fonte sem registros ativos no banco',
        });
    }

    const pesoStatus = { falha: 0, alerta: 1, ok: 2 };
    return linhas.sort((a, b) => {
        const diff = (pesoStatus[a.status] ?? 3) - (pesoStatus[b.status] ?? 3);
        if (diff !== 0) return diff;
        return a.nome.localeCompare(b.nome, 'pt-BR');
    });
};

const BannerAlertas = ({ problemas, anomaliasNorm }) => {
    if (problemas.length === 0 && anomaliasNorm === 0) return null;

    return (
        <div className="mb-6 rounded-2xl border border-rose-200 bg-rose-50 p-4 sm:p-5 shadow-sm">
            <div className="flex items-start gap-3">
                <ShieldAlert className="text-rose-600 shrink-0 mt-0.5" size={22} />
                <div className="min-w-0 flex-1">
                    <h2 className="text-sm sm:text-base font-extrabold text-rose-900">
                        Atenção: inconsistências detectadas na operação
                    </h2>
                    <ul className="mt-2 space-y-1 text-xs sm:text-sm text-rose-800">
                        {problemas.map((p) => (
                            <li key={p.nome}>
                                <strong>{p.nome}</strong> ({p.status === 'falha' ? 'Falha' : 'Alerta'}):{' '}
                                {p.motivo || 'Verificar execução do crawler'}
                            </li>
                        ))}
                        {anomaliasNorm > 0 && (
                            <li>
                                <strong>Normalização:</strong> {anomaliasNorm} registro(s) ativo(s) no banco com cidade/bairro suspeito.
                            </li>
                        )}
                    </ul>
                </div>
            </div>
        </div>
    );
};

const CardsResumoSaude = ({ linhas, ultimaExecucao, qualidade }) => {
    const totalFontes = linhas.length;
    const qtdProblemas = linhas.filter((l) => l.status !== 'ok').length;
    const qtdSaudaveis = totalFontes - qtdProblemas;
    const anomalias = qualidade?.total_anomalias ?? 0;

    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <div className="bg-white rounded-2xl border border-gray-200/90 p-5 shadow-sm flex items-center justify-between">
                <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
                        Fontes Saudáveis
                    </span>
                    <p className="text-2xl sm:text-3xl font-extrabold text-emerald-600 mt-1">
                        {qtdSaudaveis}/{totalFontes}
                    </p>
                    <span className="text-xs text-gray-500">Crawlers operando normalmente</span>
                </div>
                <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                    <CheckCircle2 size={22} />
                </div>
            </div>

            <div className="bg-white rounded-2xl border border-gray-200/90 p-5 shadow-sm flex items-center justify-between">
                <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
                        Falhas / Alertas
                    </span>
                    <p className={`text-2xl sm:text-3xl font-extrabold mt-1 ${qtdProblemas > 0 ? 'text-rose-600' : 'text-gray-900'}`}>
                        {qtdProblemas}
                    </p>
                    <span className="text-xs text-gray-500">
                        {qtdProblemas > 0 ? 'Requer verificação imediata' : 'Nenhum problema ativo'}
                    </span>
                </div>
                <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${qtdProblemas > 0 ? 'bg-rose-50 text-rose-600' : 'bg-gray-100 text-gray-500'}`}>
                    <AlertTriangle size={22} />
                </div>
            </div>

            <div className="bg-white rounded-2xl border border-gray-200/90 p-5 shadow-sm flex items-center justify-between">
                <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
                        Última Rodada Actions
                    </span>
                    <p className="text-sm sm:text-base font-extrabold text-gray-900 mt-1.5">
                        {ultimaExecucao ? formatarDataHora(ultimaExecucao.executado_em) : 'Sem registro ainda'}
                    </p>
                    <span className="text-xs text-gray-500">
                        {ultimaExecucao
                            ? `${ultimaExecucao.total_imoveis} imóveis em ${Number(ultimaExecucao.duracao_total_s || 0).toFixed(1)}s`
                            : 'Aguardando próxima execução'}
                    </span>
                </div>
                <div className="w-11 h-11 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                    <Clock size={22} />
                </div>
            </div>

            <div className="bg-white rounded-2xl border border-gray-200/90 p-5 shadow-sm flex items-center justify-between">
                <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
                        Normalização no Banco
                    </span>
                    <p className={`text-2xl sm:text-3xl font-extrabold mt-1 ${anomalias > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
                        {anomalias}
                    </p>
                    <span className="text-xs text-gray-500">
                        {anomalias > 0 ? 'Registros com texto sujo' : 'Base 100% limpa'}
                    </span>
                </div>
                <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${anomalias > 0 ? 'bg-amber-50 text-amber-600' : 'bg-emerald-50 text-emerald-600'}`}>
                    <Sparkles size={22} />
                </div>
            </div>
        </div>
    );
};

const Monitoramento = () => {
    const navigate = useNavigate();
    const [dados, setDados] = useState(null);
    const [loading, setLoading] = useState(true);
    const [erro, setErro] = useState('');
    const [filtro, setFiltro] = useState('todas');

    const carregar = useCallback(async () => {
        setLoading(true);
        setErro('');
        try {
            const res = await obterSaudeCrawlersApi();
            setDados(res);
        } catch (error) {
            if (error.status === 401) {
                navigate('/corretor/login?redirect=/monitoramento', { replace: true });
                return;
            }
            setErro(error.message || 'Erro ao carregar dados de monitoramento.');
        } finally {
            setLoading(false);
        }
    }, [navigate]);

    useEffect(() => {
        if (!estaAutenticadoCorretor()) {
            navigate('/corretor/login?redirect=/monitoramento', { replace: true });
            return;
        }
        void carregar();
    }, [carregar, navigate]);

    const linhas = useMemo(
        () => unificarFontes(dados?.fontes_banco, dados?.ultima_execucao),
        [dados],
    );

    const linhasFiltradas = useMemo(() => {
        if (filtro === 'problemas') return linhas.filter((l) => l.status !== 'ok');
        if (filtro === 'saudaveis') return linhas.filter((l) => l.status === 'ok');
        return linhas;
    }, [linhas, filtro]);

    const problemas = useMemo(() => linhas.filter((l) => l.status !== 'ok'), [linhas]);
    const qualidade = dados?.qualidade_normalizacao;
    const historico = dados?.historico_execucoes || [];

    return (
        <main className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 py-6 sm:py-8">
            <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-950 rounded-3xl p-6 sm:p-8 text-white shadow-md mb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div className="flex items-start sm:items-center gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-blue-500/20 border border-blue-400/30 flex items-center justify-center text-blue-300 shrink-0">
                        <Activity size={24} />
                    </div>
                    <div>
                        <h1 className="text-xl sm:text-2xl font-extrabold">
                            Monitoramento de Crawlers & Qualidade dos Dados
                        </h1>
                        <p className="text-xs sm:text-sm text-blue-200/80 mt-1">
                            Acompanhamento em tempo real da coleta das imobiliárias e integridade da normalização no MongoDB.
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                    <button
                        type="button"
                        onClick={carregar}
                        disabled={loading}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-xs sm:text-sm font-bold shadow-sm transition-all"
                    >
                        <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
                        <span>Atualizar agora</span>
                    </button>
                    <Link
                        to="/corretor"
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs sm:text-sm font-semibold border border-white/15 transition-all"
                    >
                        <ArrowLeft size={15} />
                        <span>Voltar ao Painel</span>
                    </Link>
                </div>
            </div>

            {erro && (
                <div className="mb-6 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 font-medium">
                    {erro}
                </div>
            )}

            {loading && !dados ? (
                <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center text-gray-500 text-sm">
                    Carregando telemetria dos crawlers e auditoria do banco...
                </div>
            ) : (
                <>
                    <BannerAlertas
                        problemas={problemas}
                        anomaliasNorm={qualidade?.total_anomalias || 0}
                    />

                    <CardsResumoSaude
                        linhas={linhas}
                        ultimaExecucao={dados?.ultima_execucao}
                        qualidade={qualidade}
                    />

                    <div className="bg-white rounded-2xl border border-gray-200/90 shadow-sm overflow-hidden mb-6">
                        <div className="p-4 sm:p-5 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                            <div className="flex items-center gap-2">
                                <Database size={18} className="text-blue-600" />
                                <h2 className="text-base font-extrabold text-gray-900">
                                    Saúde por Imobiliária ({linhasFiltradas.length})
                                </h2>
                            </div>
                            <div className="flex items-center gap-1.5">
                                {[
                                    { id: 'todas', label: `Todas (${linhas.length})` },
                                    { id: 'problemas', label: `Com Problemas (${problemas.length})` },
                                    { id: 'saudaveis', label: `Saudáveis (${linhas.length - problemas.length})` },
                                ].map((op) => (
                                    <button
                                        key={op.id}
                                        type="button"
                                        onClick={() => setFiltro(op.id)}
                                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                                            filtro === op.id
                                                ? 'bg-slate-900 text-white'
                                                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                        }`}
                                    >
                                        {op.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs sm:text-sm">
                                <thead className="bg-gray-50 text-gray-500 uppercase text-[11px] font-bold">
                                    <tr>
                                        <th className="px-4 py-3">Status</th>
                                        <th className="px-4 py-3">Imobiliária</th>
                                        <th className="px-4 py-3 text-right">Ativos no Banco</th>
                                        <th className="px-4 py-3 text-right">Última Captura</th>
                                        <th className="px-4 py-3">Última Atualização</th>
                                        <th className="px-4 py-3 text-right">Tempo</th>
                                        <th className="px-4 py-3">Observação / Erro</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {linhasFiltradas.map((item) => (
                                        <tr key={`${item.nome}-${item.source}`} className="hover:bg-gray-50/70">
                                            <td className="px-4 py-3 whitespace-nowrap">
                                                <BadgeStatus status={item.status} />
                                            </td>
                                            <td className="px-4 py-3 font-bold text-gray-900">
                                                {item.nome}
                                                {item.source && item.source !== item.nome && (
                                                    <span className="block text-[11px] font-normal text-gray-400">
                                                        {item.source}
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3 text-right font-semibold text-gray-800">
                                                {item.ativosBanco}
                                            </td>
                                            <td className="px-4 py-3 text-right text-gray-700">
                                                {item.capturadosUltima !== null ? item.capturadosUltima : '—'}
                                            </td>
                                            <td className="px-4 py-3 text-gray-600 whitespace-nowrap">
                                                {formatarDataHora(item.ultimaAtualizacao)}
                                                {item.diasSemAtualizar !== null && (
                                                    <span className="ml-1.5 text-[11px] text-gray-400">
                                                        ({item.diasSemAtualizar}d)
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3 text-right text-gray-600 whitespace-nowrap">
                                                {item.tempoUltima !== null ? `${Number(item.tempoUltima).toFixed(1)}s` : '—'}
                                            </td>
                                            <td className="px-4 py-3 text-gray-600 max-w-xs truncate" title={item.motivo || ''}>
                                                {item.motivo || '—'}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <div className="bg-white rounded-2xl border border-gray-200/90 p-5 shadow-sm">
                            <h2 className="text-base font-extrabold text-gray-900 mb-3">
                                Auditoria de Normalização no Banco
                            </h2>
                            <div className="grid grid-cols-2 gap-3 mb-4">
                                <div className="p-3 rounded-xl bg-gray-50 border border-gray-100">
                                    <span className="text-xs text-gray-500">Cidades suspeitas</span>
                                    <p className="text-xl font-extrabold text-gray-900 mt-0.5">
                                        {qualidade?.cidades_sujas ?? 0}
                                    </p>
                                </div>
                                <div className="p-3 rounded-xl bg-gray-50 border border-gray-100">
                                    <span className="text-xs text-gray-500">Bairros suspeitos</span>
                                    <p className="text-xl font-extrabold text-gray-900 mt-0.5">
                                        {qualidade?.bairros_sujos ?? 0}
                                    </p>
                                </div>
                            </div>
                            {qualidade?.exemplos?.length > 0 ? (
                                <ul className="space-y-2 text-xs">
                                    {qualidade.exemplos.map((ex, idx) => (
                                        <li
                                            key={`${ex.campo}-${ex.valor}-${idx}`}
                                            className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900"
                                        >
                                            <strong>{ex.imobiliaria || 'Desconhecida'}</strong> — {ex.campo}:{' '}
                                            <code className="font-mono break-all">{ex.valor}</code>
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <p className="text-xs text-emerald-700 font-semibold bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                                    Nenhuma anomalia de entidade HTML, UF trocada ou descrição longa encontrada nos imóveis ativos.
                                </p>
                            )}
                        </div>

                        <div className="bg-white rounded-2xl border border-gray-200/90 p-5 shadow-sm">
                            <h2 className="text-base font-extrabold text-gray-900 mb-3">
                                Histórico das Últimas Execuções
                            </h2>
                            {historico.length === 0 ? (
                                <p className="text-xs text-gray-500 bg-gray-50 rounded-xl p-4 border border-gray-100">
                                    Ainda não há rodadas registradas na coleção <code className="font-mono">crawler_runs</code>.
                                    O histórico passará a ser preenchido automaticamente na próxima execução do GitHub Actions ou <code className="font-mono">loader_mongo.py</code>.
                                </p>
                            ) : (
                                <div className="space-y-2.5">
                                    {historico.map((run, idx) => {
                                        const r = run.resumo_saude || {};
                                        return (
                                            <div
                                                key={`${run.executado_em}-${idx}`}
                                                className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border border-gray-100 bg-gray-50/70 text-xs"
                                            >
                                                <div>
                                                    <p className="font-bold text-gray-900">
                                                        {formatarDataHora(run.executado_em)}
                                                    </p>
                                                    <p className="text-gray-500">
                                                        {run.total_imoveis} imóveis • {Number(run.duracao_total_s || 0).toFixed(1)}s
                                                    </p>
                                                </div>
                                                <div className="flex items-center gap-1.5 font-bold">
                                                    <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800">
                                                        {r.ok ?? 0} OK
                                                    </span>
                                                    {(r.alerta ?? 0) > 0 && (
                                                        <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800">
                                                            {r.alerta} Alerta
                                                        </span>
                                                    )}
                                                    {(r.falha ?? 0) > 0 && (
                                                        <span className="px-2 py-0.5 rounded-md bg-rose-100 text-rose-800">
                                                            {r.falha} Falha
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </div>
                </>
            )}
        </main>
    );
};

export default Monitoramento;
