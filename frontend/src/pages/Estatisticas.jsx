import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
    BarChart3,
    Building2,
    TrendingDown,
    MapPin,
    Home,
    DollarSign,
    Layers,
    ArrowUpDown,
    ExternalLink,
    Search,
    MousePointerClick,
    Sparkles,
    Archive,
} from "lucide-react";
import { getEstatisticas } from "../services/api";
import { FILTROS_INICIAIS, salvarFiltrosSalvos, salvarPaginaSalva } from "../components/Filtros";
import { estaAutenticadoCorretor } from "../utils/authCorretor";
import { META_ESTADOS } from "../utils/estados";

const formatarMoeda = (valor) => {
    if (!valor || valor <= 0) return "—";
    return Number(valor).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL",
        maximumFractionDigits: 0,
    });
};

const formatarMoedaDecimal = (valor) => {
    if (!valor || valor <= 0) return "—";
    return Number(valor).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
};

const Estatisticas = () => {
    const navigate = useNavigate();
    const [dados, setDados] = useState(null);
    const [loading, setLoading] = useState(true);
    const [erro, setErro] = useState(null);
    const [estadoSelecionado, setEstadoSelecionado] = useState("MG");
    const [cidadeSelecionada, setCidadeSelecionada] = useState("São João del Rei");
    const [abaFaixaPreco, setAbaFaixaPreco] = useState("VENDA");
    const [buscaBairro, setBuscaBairro] = useState("");
    const [ordenacaoBairro, setOrdenacaoBairro] = useState("ativos_desc");

    useEffect(() => {
        if (!estaAutenticadoCorretor()) {
            navigate("/corretor/login?redirect=/estatisticas", { replace: true });
            return undefined;
        }

        let ativo = true;
        const carregar = async () => {
            setLoading(true);
            setErro(null);
            try {
                const res = await getEstatisticas(cidadeSelecionada, estadoSelecionado);
                if (ativo) setDados(res);
            } catch (error) {
                console.error(error);
                if (!ativo) return;
                if (error.status === 401) {
                    navigate("/corretor/login?redirect=/estatisticas", { replace: true });
                    return;
                }
                setErro("Não foi possível carregar os indicadores de mercado.");
            } finally {
                if (ativo) setLoading(false);
            }
        };
        void carregar();
        return () => {
            ativo = false;
        };
    }, [cidadeSelecionada, estadoSelecionado, navigate]);

    const navegarComFiltro = (novosFiltros) => {
        const baseFiltros = {
            ...FILTROS_INICIAIS,
            estado: estadoSelecionado || "",
            cidade: cidadeSelecionada || "",
            ordenar_por: "recente",
            ...novosFiltros,
        };
        salvarFiltrosSalvos(baseFiltros);
        salvarPaginaSalva(1);
        navigate("/");
    };

    const cidadesFiltradasPorEstado = useMemo(() => {
        const todas = dados?.cidades_disponiveis || [];
        if (!estadoSelecionado) return todas;
        return todas.filter((c) => c.estado === estadoSelecionado);
    }, [dados?.cidades_disponiveis, estadoSelecionado]);

    const estadosDisponiveis = useMemo(() => {
        const lista = dados?.estados_disponiveis || [];
        if (lista.length > 0) return lista;
        return [
            { estado: "MG", ativos: 0 },
            { estado: "SP", ativos: 0 },
        ];
    }, [dados?.estados_disponiveis]);

    const handleTrocarEstado = (novoEstado) => {
        setEstadoSelecionado(novoEstado);
        setCidadeSelecionada("");
    };

    const bairrosFiltrados = useMemo(() => {
        if (!dados?.por_bairro) return [];
        let lista = [...dados.por_bairro];
        if (buscaBairro.trim()) {
            const termo = buscaBairro.toLowerCase().trim();
            lista = lista.filter((b) => b.bairro.toLowerCase().includes(termo));
        }
        lista.sort((a, b) => {
            if (ordenacaoBairro === "m2_venda_desc") return (b.preco_m2_venda || 0) - (a.preco_m2_venda || 0);
            if (ordenacaoBairro === "m2_venda_asc") {
                const va = a.preco_m2_venda > 0 ? a.preco_m2_venda : Number.MAX_SAFE_INTEGER;
                const vb = b.preco_m2_venda > 0 ? b.preco_m2_venda : Number.MAX_SAFE_INTEGER;
                return va - vb;
            }
            if (ordenacaoBairro === "ticket_venda_desc")
                return (b.ticket_medio_venda || 0) - (a.ticket_medio_venda || 0);
            if (ordenacaoBairro === "ticket_aluguel_desc")
                return (b.ticket_medio_aluguel || 0) - (a.ticket_medio_aluguel || 0);
            return b.ativos - a.ativos;
        });
        return lista;
    }, [dados, buscaBairro, ordenacaoBairro]);

    const maiorM2Bairro = useMemo(() => {
        if (!dados?.por_bairro?.length) return 1;
        return Math.max(...dados.por_bairro.map((b) => b.preco_m2_venda || 0), 1);
    }, [dados]);

    const resumo = dados?.resumo_geral || {};
    const faixasAtuais =
        abaFaixaPreco === "VENDA" ? dados?.faixas_venda || [] : dados?.faixas_aluguel || [];
    const totalFaixasAtuais = useMemo(
        () => faixasAtuais.reduce((acc, item) => acc + (item.quantidade || 0), 0),
        [faixasAtuais]
    );

    return (
        <div className="mx-auto max-w-[1440px] px-4 py-9 sm:px-8 sm:py-12 xl:px-12">
            {/* Cabeçalho / Filtro de Cidade */}
            <div className="mb-6 rounded-xl bg-forest p-6 text-white sm:p-8">
                <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
                    <div>
                        <p className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-[.12em] text-lime">
                            <Sparkles size={14} />
                            Inteligência imobiliária
                        </p>
                        <h1 className="font-display text-4xl leading-[1.06] tracking-[-.04em] md:text-5xl">
                            Panorama do mercado
                        </h1>
                        <p className="mt-3 max-w-2xl text-sm text-[#e0e9dd] sm:text-base">
                            Indicadores consolidados de preço por m², liquidez de estoque, avaliação por bairro e
                            participação de mercado das imobiliárias monitoradas.
                        </p>
                    </div>

                    <div className="flex shrink-0 flex-col items-stretch gap-3 sm:flex-row sm:items-end">
                        <div className="rounded-lg border border-white/20 bg-white/10 px-3.5 py-2">
                            <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-[.12em] text-lime">
                                Estado (UF)
                            </span>
                            <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                    type="button"
                                    onClick={() => handleTrocarEstado("")}
                                    className={`rounded-md px-2.5 py-1 text-xs font-bold transition-colors ${
                                        !estadoSelecionado
                                            ? "bg-lime text-forest"
                                            : "bg-white/10 text-[#e0e9dd] hover:bg-white/20"
                                    }`}
                                >
                                    Todos
                                </button>
                                {estadosDisponiveis.map((item) => {
                                    const uf = item.estado;
                                    const ativo = estadoSelecionado === uf;
                                    const meta = META_ESTADOS[uf];
                                    return (
                                        <button
                                            key={uf}
                                            type="button"
                                            onClick={() => handleTrocarEstado(uf)}
                                            title={meta ? `${meta.nome} — ${meta.regiao}` : uf}
                                            className={`rounded-md px-2.5 py-1 text-xs font-bold transition-colors ${
                                                ativo
                                                    ? "bg-lime text-forest"
                                                    : "bg-white/10 text-[#e0e9dd] hover:bg-white/20"
                                            }`}
                                        >
                                            {uf}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="rounded-lg border border-white/20 bg-white/10 px-3.5 py-2">
                            <label
                                htmlFor="seletor-cidade-estatisticas"
                                className="mb-1 block text-[10px] font-bold uppercase tracking-[.12em] text-lime"
                            >
                                Recorte geográfico {estadoSelecionado ? `(${estadoSelecionado})` : ""}
                            </label>
                            <div className="flex items-center gap-2">
                                <MapPin size={15} className="shrink-0 text-lime" />
                                <select
                                    id="seletor-cidade-estatisticas"
                                    value={cidadeSelecionada}
                                    onChange={(e) => setCidadeSelecionada(e.target.value)}
                                    className="cursor-pointer bg-transparent pr-2 text-sm font-semibold text-white focus:outline-none"
                                >
                                    <option value="" className="text-ink">
                                        {estadoSelecionado
                                            ? `Todas de ${estadoSelecionado} (${cidadesFiltradasPorEstado.length})`
                                            : "Todas as Cidades"}
                                    </option>
                                    {cidadesFiltradasPorEstado.map((c) => (
                                        <option key={c.cidade} value={c.cidade} className="text-ink">
                                            {c.cidade} ({c.ativos} ativos)
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {erro && (
                <div className="mb-6 rounded-xl border border-[#e6d4a8] bg-[#f7eedb] p-4 text-sm font-medium text-[#774708]">
                    {erro}
                </div>
            )}

            {loading ? (
                <div className="space-y-6">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        {[1, 2, 3, 4].map((n) => (
                            <div
                                key={n}
                                className="h-36 animate-pulse rounded-xl border border-line bg-white p-5"
                            >
                                <div className="mb-4 h-4 w-1/2 rounded bg-sage" />
                                <div className="mb-3 h-8 w-3/4 rounded bg-sage" />
                                <div className="h-3 w-2/3 rounded bg-paper" />
                            </div>
                        ))}
                    </div>
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                        <div className="h-80 animate-pulse rounded-xl border border-line bg-white p-6" />
                        <div className="h-80 animate-pulse rounded-xl border border-line bg-white p-6" />
                    </div>
                </div>
            ) : (
                <>
                    {/* KPIs Executivos */}
                    <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        {/* Card 1: Estoque & Liquidez */}
                        <div className="flex flex-col justify-between rounded-xl border border-line bg-white p-5">
                            <div className="mb-2 flex items-center justify-between">
                                <span className="text-sm font-bold text-muted">
                                    Estoque ativo
                                </span>
                                <Home size={18} className="text-moss" />
                            </div>
                            <div>
                                <div className="flex items-baseline gap-2">
                                    <span className="font-display text-[clamp(1.7rem,3vw,2.4rem)] leading-tight tracking-tight text-ink">
                                        {(resumo.total_ativos || 0).toLocaleString("pt-BR")}
                                    </span>
                                    <span className="text-xs font-semibold text-muted">anúncios</span>
                                </div>
                                <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
                                    <span className="rounded-md bg-sage px-2 py-0.5 font-bold text-forest">
                                        {resumo.ativos_venda || 0} Venda
                                    </span>
                                    <span className="rounded-md bg-paper px-2 py-0.5 font-bold text-ink border border-line">
                                        {resumo.ativos_aluguel || 0} Aluguel
                                    </span>
                                </div>
                            </div>
                            <div className="mt-3 flex items-center justify-between border-t border-line pt-2.5 text-xs text-muted">
                                <span className="flex items-center gap-1">
                                    <Archive size={12} className="text-moss" />
                                    Histórico: <strong className="text-ink">{resumo.total_descontinuados || 0}</strong>
                                </span>
                                <span className="font-bold text-forest">
                                    {resumo.taxa_absorcao_pct || 0}% giro
                                </span>
                            </div>
                        </div>

                        {/* Card 2: Valor do Metro Quadrado */}
                        <div className="flex flex-col justify-between rounded-xl border border-line bg-white p-5">
                            <div className="mb-2 flex items-center justify-between">
                                <span className="text-sm font-bold text-muted">
                                    Venda por m²
                                </span>
                                <Layers size={18} className="text-moss" />
                            </div>
                            <div>
                                <div className="flex items-baseline gap-1.5">
                                    <span className="font-display text-[clamp(1.6rem,2.8vw,2.3rem)] leading-tight tracking-tight text-ink">
                                        {formatarMoeda(resumo.preco_m2_venda)}
                                    </span>
                                    <span className="text-xs font-semibold text-muted">/m²</span>
                                </div>
                                <p className="mt-1 text-xs text-muted">
                                    Média com área útil/construída informada
                                </p>
                            </div>
                            <div className="mt-3 flex items-center justify-between border-t border-line pt-2.5 text-xs">
                                <span className="text-muted">Locação por m²:</span>
                                <span className="font-bold text-forest">
                                    {resumo.preco_m2_aluguel > 0
                                        ? `${formatarMoedaDecimal(resumo.preco_m2_aluguel)}/m²`
                                        : "—"}
                                </span>
                            </div>
                        </div>

                        {/* Card 3: Ticket Médio e Mediana Venda */}
                        <div className="flex flex-col justify-between rounded-xl border border-line bg-white p-5">
                            <div className="mb-2 flex items-center justify-between">
                                <span className="text-sm font-bold text-muted">
                                    Preço de venda
                                </span>
                                <DollarSign size={18} className="text-moss" />
                            </div>
                            <div>
                                <div className="font-display text-[clamp(1.6rem,2.8vw,2.3rem)] leading-tight tracking-tight text-ink">
                                    {formatarMoeda(resumo.mediana_venda)}
                                </div>
                                <span className="text-xs font-bold text-forest">
                                    Mediana dos anúncios de venda
                                </span>
                            </div>
                            <div className="mt-3 flex items-center justify-between border-t border-line pt-2.5 text-xs">
                                <span className="text-muted">Média aritmética:</span>
                                <span className="font-bold text-ink">
                                    {formatarMoeda(resumo.ticket_medio_venda)}
                                </span>
                            </div>
                        </div>

                        {/* Card 4: Aluguel & Oportunidades */}
                        <div className="flex flex-col justify-between rounded-xl border border-line bg-white p-5">
                            <div className="mb-2 flex items-center justify-between">
                                <span className="text-sm font-bold text-muted">
                                    Preço de aluguel
                                </span>
                                <TrendingDown size={18} className="text-moss" />
                            </div>
                            <div>
                                <div className="flex items-baseline gap-1.5">
                                    <span className="font-display text-[clamp(1.6rem,2.8vw,2.3rem)] leading-tight tracking-tight text-ink">
                                        {formatarMoeda(resumo.mediana_aluguel)}
                                    </span>
                                    <span className="text-xs font-semibold text-muted">/mês</span>
                                </div>
                                <p className="mt-1 text-xs text-muted">
                                    Média locação: <strong className="text-ink">{formatarMoeda(resumo.ticket_medio_aluguel)}</strong>
                                </p>
                            </div>
                            <div className="mt-3 flex items-center justify-between border-t border-line pt-2.5 text-xs">
                                <button
                                    type="button"
                                    onClick={() => navegarComFiltro({ apenas_queda_preco: true })}
                                    className="inline-flex items-center gap-1 font-bold text-forest hover:underline"
                                >
                                    <TrendingDown size={13} />
                                    {resumo.total_com_queda_preco || 0} com queda
                                </button>
                                <span className="flex items-center gap-1 text-muted">
                                    <MousePointerClick size={12} />
                                    {resumo.total_cliques || 0} leads
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Grid: Tipos de Imóvel + Faixas de Preço */}
                    <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
                        {/* Distribuição por Tipo de Imóvel */}
                        <div className="rounded-xl border border-line bg-white p-5 sm:p-6">
                            <div className="mb-5">
                                <h2 className="flex items-center gap-2 font-display text-2xl text-ink">
                                    <BarChart3 size={19} className="text-forest" />
                                    Estoque por tipo de imóvel
                                </h2>
                                <p className="mt-1 text-sm text-muted">
                                    Selecione uma categoria para explorar os anúncios ativos.
                                </p>
                            </div>

                            <div className="space-y-2.5">
                                {dados?.por_tipo?.map((item) => (
                                    <button
                                        type="button"
                                        key={item.tipo}
                                        onClick={() => navegarComFiltro({ tipo: item.tipo })}
                                        className="group w-full cursor-pointer rounded-lg border border-transparent p-2.5 text-left transition-colors hover:border-line hover:bg-paper"
                                    >
                                        <div className="mb-1.5 flex items-center justify-between gap-2 text-sm">
                                            <div className="flex items-center gap-2">
                                                <span className="font-bold text-ink group-hover:text-forest group-hover:underline">
                                                    {item.tipo}
                                                </span>
                                                <span className="rounded-md bg-sage px-2 py-0.5 text-xs font-bold text-forest">
                                                    {item.ativos} · {item.percentual}%
                                                </span>
                                            </div>
                                            <div className="text-right text-xs">
                                                {item.preco_m2_venda > 0 && (
                                                    <span className="mr-3 font-bold text-forest">
                                                        {formatarMoeda(item.preco_m2_venda)}/m²
                                                    </span>
                                                )}
                                                <span className="text-muted">
                                                    Média:{" "}
                                                    <strong className="text-ink">
                                                        {formatarMoeda(item.ticket_medio_venda)}
                                                    </strong>
                                                </span>
                                            </div>
                                        </div>

                                        <div className="h-2 w-full overflow-hidden rounded-full bg-sage">
                                            <div
                                                className="h-full rounded-full bg-moss transition-all duration-500"
                                                style={{ width: `${Math.max(item.percentual, 2)}%` }}
                                            />
                                        </div>

                                        <div className="mt-1.5 flex items-center justify-between text-[11px] text-muted">
                                            <span>
                                                {item.venda} à venda · {item.aluguel} para alugar
                                            </span>
                                            {item.ticket_medio_aluguel > 0 && (
                                                <span>
                                                    Aluguel médio: {formatarMoeda(item.ticket_medio_aluguel)}
                                                </span>
                                            )}
                                        </div>
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Pirâmide de Faixas de Preço */}
                        <div className="flex flex-col justify-between rounded-xl border border-line bg-white p-5 sm:p-6">
                            <div>
                                <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                                    <div>
                                        <h2 className="flex items-center gap-2 font-display text-2xl text-ink">
                                            <DollarSign size={19} className="text-forest" />
                                            Distribuição por faixa de preço
                                        </h2>
                                        <p className="mt-1 text-sm text-muted">
                                            Concentração da oferta ativa por faixa de orçamento.
                                        </p>
                                    </div>

                                    <div className="inline-flex shrink-0 gap-1 self-start rounded-lg border border-line bg-paper p-1">
                                        <button
                                            type="button"
                                            onClick={() => setAbaFaixaPreco("VENDA")}
                                            className={`rounded-md px-3 py-1.5 text-xs font-bold transition-colors ${
                                                abaFaixaPreco === "VENDA"
                                                    ? "bg-forest text-white"
                                                    : "text-ink hover:bg-sage"
                                            }`}
                                        >
                                            Venda
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setAbaFaixaPreco("ALUGUEL")}
                                            className={`rounded-md px-3 py-1.5 text-xs font-bold transition-colors ${
                                                abaFaixaPreco === "ALUGUEL"
                                                    ? "bg-forest text-white"
                                                    : "text-ink hover:bg-sage"
                                            }`}
                                        >
                                            Aluguel
                                        </button>
                                    </div>
                                </div>

                                <div className="mt-2 space-y-4">
                                    {faixasAtuais.map((f) => {
                                        const pct =
                                            totalFaixasAtuais > 0
                                                ? Math.round((f.quantidade / totalFaixasAtuais) * 1000) / 10
                                                : 0;
                                        return (
                                            <div key={f.faixa} className="space-y-2">
                                                <div className="flex items-center justify-between text-sm">
                                                    <span className="font-bold text-ink">{f.faixa}</span>
                                                    <span className="font-bold text-ink">
                                                        {f.quantidade.toLocaleString("pt-BR")}{" "}
                                                        <span className="font-normal text-muted">· {pct}%</span>
                                                    </span>
                                                </div>
                                                <div className="h-2.5 w-full overflow-hidden rounded-full bg-sage">
                                                    <div
                                                        className={`h-full rounded-full transition-all duration-500 ${
                                                            abaFaixaPreco === "VENDA"
                                                                ? "bg-moss"
                                                                : "bg-forest"
                                                        }`}
                                                        style={{ width: `${Math.max(pct, 2)}%` }}
                                                    />
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="mt-6 flex items-center justify-between border-t border-line pt-4 text-xs text-muted">
                                <span>
                                    Total analisado com preço divulgado:{" "}
                                    <strong className="text-ink">{totalFaixasAtuais}</strong>
                                </span>
                                <button
                                    type="button"
                                    onClick={() => navegarComFiltro({ modalidade: abaFaixaPreco })}
                                    className="inline-flex items-center gap-1 font-bold text-forest hover:underline"
                                >
                                    Explorar {abaFaixaPreco.toLowerCase()}
                                    <ExternalLink size={12} />
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Ranking de Valorização por Bairro */}
                    <div className="mb-6 overflow-hidden rounded-xl border border-line bg-white">
                        <div className="flex flex-col gap-4 p-5 sm:p-6 md:flex-row md:items-center md:justify-between">
                            <div>
                                <h2 className="flex items-center gap-2 font-display text-2xl text-ink">
                                    <MapPin size={19} className="text-forest" />
                                    Mapa de valorização por bairro
                                </h2>
                                <p className="mt-1 text-sm text-muted">
                                    Comparativo de preço do m², ticket médio e liquidez por bairro (mínimo de 2 imóveis ativos).
                                </p>
                            </div>

                            <div className="flex flex-col gap-2 sm:flex-row">
                                <div className="relative">
                                    <Search
                                        size={14}
                                        className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                                    />
                                    <input
                                        type="text"
                                        value={buscaBairro}
                                        onChange={(e) => setBuscaBairro(e.target.value)}
                                        placeholder="Filtrar bairro..."
                                        className="min-h-10 w-full rounded-lg border border-line bg-white pl-8 pr-3 text-xs text-ink outline-none placeholder:text-muted focus:border-forest sm:w-48"
                                    />
                                </div>

                                <div className="flex min-h-10 items-center gap-1.5 rounded-lg border border-line bg-white px-3">
                                    <ArrowUpDown size={13} className="shrink-0 text-muted" />
                                    <select
                                        value={ordenacaoBairro}
                                        onChange={(e) => setOrdenacaoBairro(e.target.value)}
                                        className="cursor-pointer bg-transparent text-xs font-bold text-ink focus:outline-none"
                                    >
                                        <option value="ativos_desc">Maior estoque ativo</option>
                                        <option value="m2_venda_desc">Maior valor do m² (venda)</option>
                                        <option value="m2_venda_asc">Menor valor do m² (oportunidade)</option>
                                        <option value="ticket_venda_desc">Maior ticket médio (venda)</option>
                                        <option value="ticket_aluguel_desc">Maior aluguel médio</option>
                                    </select>
                                </div>
                            </div>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full border-collapse text-left">
                                <thead>
                                    <tr className="border-y border-line bg-sage text-xs font-bold text-forest">
                                        <th className="px-5 py-3">Bairro</th>
                                        <th className="px-3 py-3 text-center">Oferta (V / A)</th>
                                        <th className="px-3 py-3">Valor médio do m²</th>
                                        <th className="px-3 py-3 text-right">Ticket médio venda</th>
                                        <th className="px-3 py-3 text-right">Aluguel médio</th>
                                        <th className="px-5 py-3 text-right">Ação</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-line text-sm">
                                    {bairrosFiltrados.length === 0 ? (
                                        <tr>
                                            <td colSpan={6} className="py-10 text-center text-xs text-muted">
                                                Nenhum bairro encontrado com os critérios selecionados.
                                            </td>
                                        </tr>
                                    ) : (
                                        bairrosFiltrados.map((b, idx) => {
                                            const pctM2 =
                                                b.preco_m2_venda > 0
                                                    ? Math.min(
                                                          100,
                                                          Math.max(
                                                              8,
                                                              Math.round((b.preco_m2_venda / maiorM2Bairro) * 100)
                                                          )
                                                      )
                                                    : 0;
                                            return (
                                                <tr
                                                    key={b.bairro}
                                                    className="transition-colors hover:bg-paper"
                                                >
                                                    <td className="px-5 py-3">
                                                        <div className="flex items-center gap-2.5">
                                                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-sage text-xs font-bold text-forest">
                                                                {idx + 1}
                                                            </span>
                                                            <div>
                                                                <span className="block font-bold text-ink">
                                                                    {b.bairro}
                                                                </span>
                                                                {b.descontinuados > 0 && (
                                                                    <span className="text-[11px] text-muted">
                                                                        {b.descontinuados} absorvidos no histórico
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="px-3 py-3 text-center">
                                                        <span className="font-bold text-ink">{b.ativos}</span>
                                                        <span className="ml-1 text-xs text-muted">
                                                            ({b.venda}V / {b.aluguel}A)
                                                        </span>
                                                    </td>
                                                    <td className="min-w-[180px] px-3 py-3">
                                                        {b.preco_m2_venda > 0 ? (
                                                            <div>
                                                                <div className="mb-1 flex items-center justify-between text-xs">
                                                                    <span className="font-bold text-forest">
                                                                        {formatarMoeda(b.preco_m2_venda)}/m²
                                                                    </span>
                                                                </div>
                                                                <div className="h-1.5 w-full overflow-hidden rounded-full bg-sage">
                                                                    <div
                                                                        className="h-full rounded-full bg-moss"
                                                                        style={{ width: `${pctM2}%` }}
                                                                    />
                                                                </div>
                                                            </div>
                                                        ) : (
                                                            <span className="text-xs text-muted">Sem área inf.</span>
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-3 text-right font-bold text-ink">
                                                        {formatarMoeda(b.ticket_medio_venda)}
                                                    </td>
                                                    <td className="px-3 py-3 text-right font-medium text-muted">
                                                        {formatarMoeda(b.ticket_medio_aluguel)}
                                                    </td>
                                                    <td className="px-5 py-3 text-right">
                                                        <button
                                                            type="button"
                                                            onClick={() => navegarComFiltro({ bairro: b.bairro })}
                                                            className="inline-flex items-center gap-1 rounded-md border border-line bg-white px-3 py-1.5 text-xs font-bold text-forest transition-colors hover:bg-sage"
                                                        >
                                                            Ver imóveis
                                                            <ExternalLink size={11} />
                                                        </button>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* Market Share das Imobiliárias e Leads B2B */}
                    <div className="overflow-hidden rounded-xl border border-line bg-white">
                        <div className="flex flex-col gap-2 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
                            <div>
                                <h2 className="flex items-center gap-2 font-display text-2xl text-ink">
                                    <Building2 size={19} className="text-forest" />
                                    Market share &amp; desempenho por imobiliária
                                </h2>
                                <p className="mt-1 text-sm text-muted">
                                    Participação sobre o estoque ativo, perfil de carteira e leads gerados pela plataforma.
                                </p>
                            </div>
                            <span className="self-start rounded-md bg-sage px-3 py-1 text-xs font-bold text-forest">
                                {resumo.total_imobiliarias_ativas || 0} imobiliárias ativas
                            </span>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full border-collapse text-left">
                                <thead>
                                    <tr className="border-y border-line bg-sage text-xs font-bold text-forest">
                                        <th className="px-5 py-3">Imobiliária</th>
                                        <th className="px-3 py-3">Market share (estoque ativo)</th>
                                        <th className="px-3 py-3 text-center">Carteira (Venda / Aluguel)</th>
                                        <th className="px-3 py-3 text-right">Ticket médio venda</th>
                                        <th className="px-3 py-3 text-right">Ticket médio aluguel</th>
                                        <th className="px-3 py-3 text-center">Leads gerados</th>
                                        <th className="px-5 py-3 text-right">Catálogo</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-line text-sm">
                                    {dados?.por_imobiliaria?.map((imob) => (
                                        <tr key={imob.imobiliaria} className="transition-colors hover:bg-paper">
                                            <td className="px-5 py-3.5">
                                                <span className="block font-bold text-ink">
                                                    {imob.imobiliaria}
                                                </span>
                                                {imob.descontinuados > 0 && (
                                                    <span className="text-[11px] text-muted">
                                                        {imob.descontinuados} encerrados/vendidos
                                                    </span>
                                                )}
                                            </td>
                                            <td className="min-w-[190px] px-3 py-3.5">
                                                <div className="mb-1 flex items-center justify-between text-xs">
                                                    <span className="font-bold text-ink">
                                                        {imob.ativos} imóveis
                                                    </span>
                                                    <span className="font-bold text-forest">
                                                        {imob.market_share_pct}%
                                                    </span>
                                                </div>
                                                <div className="h-2 w-full overflow-hidden rounded-full bg-sage">
                                                    <div
                                                        className="h-full rounded-full bg-moss"
                                                        style={{
                                                            width: `${Math.max(imob.market_share_pct, 2)}%`,
                                                        }}
                                                    />
                                                </div>
                                            </td>
                                            <td className="px-3 py-3.5 text-center text-xs">
                                                <span className="mr-1 rounded-md bg-sage px-2 py-0.5 font-bold text-forest">
                                                    {imob.venda} Venda
                                                </span>
                                                <span className="rounded-md border border-line bg-paper px-2 py-0.5 font-semibold text-ink">
                                                    {imob.aluguel} Aluguel
                                                </span>
                                            </td>
                                            <td className="px-3 py-3.5 text-right font-bold text-ink">
                                                {formatarMoeda(imob.ticket_medio_venda)}
                                            </td>
                                            <td className="px-3 py-3.5 text-right text-muted">
                                                {formatarMoeda(imob.ticket_medio_aluguel)}
                                            </td>
                                            <td className="px-3 py-3.5 text-center">
                                                <span
                                                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-bold ${
                                                        imob.cliques > 0
                                                            ? "bg-lime text-forest"
                                                            : "bg-paper text-muted"
                                                    }`}
                                                >
                                                    <MousePointerClick size={12} />
                                                    {imob.cliques || 0}
                                                </span>
                                            </td>
                                            <td className="px-5 py-3.5 text-right">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        navegarComFiltro({ imobiliaria: imob.imobiliaria })
                                                    }
                                                    className="inline-flex items-center gap-1 text-xs font-bold text-forest hover:underline"
                                                >
                                                    Filtrar
                                                    <ExternalLink size={11} />
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
};

export default Estatisticas;

