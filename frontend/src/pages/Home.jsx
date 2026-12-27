import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
    SearchX,
    Search,
    SlidersHorizontal,
    ArrowUpDown,
    ArrowRight,
    X,
    ChevronLeft,
    ChevronRight,
    MapPin,
    Heart,
} from 'lucide-react';
import ImovelCard from '../components/ImovelCard';
import HeroArchitecture from '../components/HeroArchitecture';
import Filtros, {
    FILTROS_INICIAIS,
    obterFiltrosSalvos,
    salvarFiltrosSalvos,
    obterPaginaSalva,
    salvarPaginaSalva,
    obterScrollSalvo,
    salvarScrollSalvo,
} from '../components/Filtros';
import { getImoveis, getFiltros } from '../services/api';
import {
    META_ESTADOS,
    obterEstadosDisponiveis,
    obterNomeEstado,
    obterCidadesDoEstado,
    obterBairrosDoEscopo,
    obterImobiliariasDoEstado,
} from '../utils/estados';

const SKELETON_IDS = ['sk-1', 'sk-2', 'sk-3', 'sk-4', 'sk-5', 'sk-6', 'sk-7', 'sk-8', 'sk-9'];

const VALORES_PADRAO_CAMPO = {
    status: 'ativos',
    apenas_com_foto: false,
    apenas_queda_preco: false,
};

const obterSufixoModalidadeTitulo = (modalidade) => {
    if (modalidade === 'VENDA') return 'à venda';
    if (modalidade === 'ALUGUEL') return 'para alugar';
    return 'disponíveis';
};

const construirChipsFiltrosAtivos = (filtros) => {
    const chips = [];

    if (filtros.modalidade) {
        chips.push({
            key: 'modalidade',
            label: filtros.modalidade === 'VENDA' ? 'Comprar' : 'Alugar',
        });
    }

    const camposSimples = [
        ['busca', (v) => `"${v}"`],
        ['estado', (v) => `Estado: ${obterNomeEstado(v)} (${v})`],
        ['cidade', (v) => v],
        ['bairro', (v) => `Bairro: ${v}`],
        ['tipo', (v) => String(v).replaceAll(',', ' + ')],
        ['subtipo', (v) => v],
        ['imobiliaria', (v) => v],
        ['preco_min', (v) => `Mín R$ ${Number(v).toLocaleString('pt-BR')}`],
        ['preco_max', (v) => `Máx R$ ${Number(v).toLocaleString('pt-BR')}`],
        ['quartos_min', (v) => `${v}+ quartos`],
        ['suites_min', (v) => `${v}+ suítes`],
        ['banheiros_min', (v) => `${v}+ banheiros`],
        ['vagas_min', (v) => `${v}+ vagas`],
        ['area_min', (v) => `Área mín ${v} m²`],
        ['area_max', (v) => `Área máx ${v} m²`],
    ];

    for (const [key, formatar] of camposSimples) {
        if (filtros[key]) {
            chips.push({ key, label: formatar(filtros[key]) });
        }
    }

    if (filtros.apenas_com_foto) {
        chips.push({ key: 'apenas_com_foto', label: 'Com fotos' });
    }
    if (filtros.apenas_queda_preco) {
        chips.push({ key: 'apenas_queda_preco', label: 'Redução de preço' });
    }
    if (filtros.status && filtros.status !== 'ativos') {
        const labelStatus =
            filtros.status === 'descontinuados' ? 'Inativos / Histórico' : 'Todos os status';
        chips.push({ key: 'status', label: labelStatus });
    }

    return chips;
};

const GradeResultadosImoveis = ({ loading, erro, imoveis, onLimparFiltros }) => {
    if (loading) {
        return (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {SKELETON_IDS.map((skId) => (
                    <div
                        key={skId}
                        className="h-[395px] animate-pulse overflow-hidden rounded-xl border border-line bg-white"
                    >
                        <div className="aspect-[1.59] bg-sage"></div>
                        <div className="space-y-3 p-4">
                            <div className="h-6 w-2/5 rounded bg-sage"></div>
                            <div className="h-4 w-4/5 rounded bg-sage"></div>
                            <div className="h-3.5 w-1/2 rounded bg-paper"></div>
                            <div className="flex gap-3 pt-2">
                                <div className="h-4 w-14 rounded bg-paper"></div>
                                <div className="h-4 w-14 rounded bg-paper"></div>
                                <div className="h-4 w-12 rounded bg-paper"></div>
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        );
    }

    if (erro) {
        return (
            <div className="rounded-xl border border-dashed border-[#e6d4a8] bg-[#f7eedb]/60 px-5 py-16 text-center">
                <div className="mx-auto mb-3 grid size-12 place-items-center rounded-lg bg-[#f7eedb] text-[#774708]">
                    <SearchX size={26} />
                </div>
                <h3 className="font-display text-2xl text-ink">Erro de conexão com a API</h3>
                <p className="mx-auto mt-1.5 max-w-md text-sm text-muted">
                    Não foi possível carregar os imóveis. Verifique se o backend está em execução.
                </p>
            </div>
        );
    }

    if (imoveis.length > 0) {
        return (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {imoveis.map((imovel) => (
                    <ImovelCard key={imovel.id_unico} imovel={imovel} />
                ))}
            </div>
        );
    }

    return (
        <div className="rounded-xl border border-line bg-white px-5 py-14 text-center">
            <div className="mx-auto mb-3 grid size-12 place-items-center rounded-lg bg-sage text-forest">
                <SearchX size={24} />
            </div>
            <h3 className="font-display text-2xl text-ink">Nenhum imóvel encontrado</h3>
            <p className="mx-auto mt-1.5 mb-5 max-w-md text-sm text-muted">
                Não encontramos imóveis com essa combinação exata de filtros.
            </p>
            <button
                type="button"
                onClick={onLimparFiltros}
                className="inline-flex min-h-11 items-center justify-center rounded-lg border border-line bg-white px-4 text-sm font-bold text-ink transition-colors hover:bg-sage"
            >
                Limpar todos os filtros
            </button>
        </div>
    );
};

const Home = () => {
    const [filtros, setFiltros] = useState(() => obterFiltrosSalvos());

    const [meta, setMeta] = useState(() => ({
        total: 0,
        page: obterPaginaSalva(),
        pages: 1,
    }));

    const [imoveis, setImoveis] = useState([]);
    const [opcoesFiltro, setOpcoesFiltro] = useState({
        estados: [],
        cidades_por_estado: {},
        imobiliarias_por_estado: {},
        cidades: [],
        bairros: [],
        bairros_por_cidade: {},
        tipos: [],
        subtipos: [],
        subtipos_por_tipo: {},
        imobiliarias: [],
    });
    const [loading, setLoading] = useState(true);
    const [erro, setErro] = useState(false);
    const [abertoMobile, setAbertoMobile] = useState(false);
    const [scrollRestaurado, setScrollRestaurado] = useState(false);
    const [buscaHero, setBuscaHero] = useState(() => filtros.busca || '');
    const [cidadeHero, setCidadeHero] = useState(() => filtros.cidade || '');

    useEffect(() => {
        setBuscaHero(filtros.busca || '');
        setCidadeHero(filtros.cidade || '');
    }, [filtros.busca, filtros.cidade]);

    // Salva filtros e página atual no sessionStorage
    useEffect(() => {
        salvarFiltrosSalvos(filtros);
        salvarPaginaSalva(meta.page);
    }, [filtros, meta.page]);

    // Salva scroll periodicamente no sessionStorage
    useEffect(() => {
        let scrollTimer;
        const aoRolar = () => {
            clearTimeout(scrollTimer);
            scrollTimer = setTimeout(() => {
                salvarScrollSalvo(window.scrollY);
            }, 100);
        };
        window.addEventListener('scroll', aoRolar, { passive: true });
        return () => {
            clearTimeout(scrollTimer);
            window.removeEventListener('scroll', aoRolar);
        };
    }, []);

    // Restaura posição do scroll ao carregar a página vindo de um retorno
    useEffect(() => {
        if (!loading && !scrollRestaurado && imoveis.length > 0) {
            const scrollSalvo = obterScrollSalvo();
            if (scrollSalvo > 0) {
                setTimeout(() => {
                    window.scrollTo({ top: scrollSalvo, behavior: 'instant' });
                }, 50);
            }
            setScrollRestaurado(true);
        }
    }, [loading, scrollRestaurado, imoveis.length]);

    useEffect(() => {
        getFiltros(filtros.status || 'ativos')
            .then((data) => setOpcoesFiltro(data))
            .catch(() => {});
    }, [filtros.status]);

    useEffect(() => {
        const fetchDados = async () => {
            setLoading(true);
            setErro(false);
            try {
                const dados = await getImoveis({
                    page: meta.page,
                    limit: 12,
                    ...filtros,
                });
                setImoveis(dados.data || []);
                setMeta((prev) => ({ ...dados.meta, page: prev.page }));
            } catch (error) {
                console.error(error);
                setErro(true);
                setImoveis([]);
            } finally {
                setLoading(false);
            }
        };
        void fetchDados();
    }, [filtros, meta.page]);

    const handleAplicarFiltros = (novosFiltros) => {
        salvarScrollSalvo(0);
        setMeta((m) => ({ ...m, page: 1 }));
        setFiltros((prev) => ({
            ...novosFiltros,
            ordenar_por: prev.ordenar_por,
        }));
    };

    const handleLimparFiltros = () => {
        salvarScrollSalvo(0);
        setMeta((m) => ({ ...m, page: 1 }));
        setFiltros({ ...FILTROS_INICIAIS, ordenar_por: filtros.ordenar_por });
    };

    const removerFiltroIndividual = (chave) => {
        salvarScrollSalvo(0);
        setMeta((m) => ({ ...m, page: 1 }));
        setFiltros((prev) => ({
            ...prev,
            [chave]: VALORES_PADRAO_CAMPO[chave] ?? '',
        }));
    };

    const handleOrdenarPor = (novoOrdenamento) => {
        salvarScrollSalvo(0);
        setMeta((m) => ({ ...m, page: 1 }));
        setFiltros((prev) => ({
            ...prev,
            ordenar_por: novoOrdenamento,
        }));
    };

    const mudarPagina = (novaPagina) => {
        salvarScrollSalvo(0);
        setMeta((prev) => ({ ...prev, page: novaPagina }));
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const chipsAtivos = useMemo(() => construirChipsFiltrosAtivos(filtros), [filtros]);

    const paginasVisiveis = useMemo(() => {
        const totalPaginas = meta.pages || 1;
        const atual = meta.page || 1;
        const delta = 2;
        const inicio = Math.max(1, atual - delta);
        const fim = Math.min(totalPaginas, atual + delta);
        const lista = [];
        for (let i = inicio; i <= fim; i++) {
            lista.push(i);
        }
        return lista;
    }, [meta.page, meta.pages]);

    const handleSelecionarEstadoRapido = (novoEstado) => {
        salvarScrollSalvo(0);
        setMeta((m) => ({ ...m, page: 1 }));
        setFiltros((prev) => {
            const cidadesValidas = obterCidadesDoEstado(opcoesFiltro, novoEstado);
            const cidadeMantida = prev.cidade && cidadesValidas.includes(prev.cidade) ? prev.cidade : '';
            const bairrosValidos = obterBairrosDoEscopo(opcoesFiltro, novoEstado, cidadeMantida);
            const bairroMantido = prev.bairro && bairrosValidos.includes(prev.bairro) ? prev.bairro : '';
            const imobsValidas = obterImobiliariasDoEstado(opcoesFiltro, novoEstado);
            const imobMantida = prev.imobiliaria && imobsValidas.includes(prev.imobiliaria) ? prev.imobiliaria : '';
            return {
                ...prev,
                estado: novoEstado,
                cidade: cidadeMantida,
                bairro: bairroMantido,
                imobiliaria: imobMantida,
            };
        });
    };

    const estadosDisponiveis = useMemo(() => obterEstadosDisponiveis(opcoesFiltro), [opcoesFiltro]);
    const cidadesDisponiveisHero = useMemo(
        () => obterCidadesDoEstado(opcoesFiltro, filtros.estado),
        [opcoesFiltro, filtros.estado]
    );

    const handleSubmitHero = (e) => {
        e.preventDefault();
        salvarScrollSalvo(0);
        setMeta((m) => ({ ...m, page: 1 }));
        setFiltros((prev) => {
            const trocouCidade = cidadeHero !== prev.cidade;
            const bairrosValidos = obterBairrosDoEscopo(opcoesFiltro, prev.estado, cidadeHero);
            const bairroMantido =
                !trocouCidade || (prev.bairro && bairrosValidos.includes(prev.bairro))
                    ? prev.bairro
                    : '';
            return {
                ...prev,
                cidade: cidadeHero,
                busca: buscaHero.trim(),
                bairro: bairroMantido,
            };
        });
    };

    const sufixoModalidade = obterSufixoModalidadeTitulo(filtros.modalidade);
    let labelLocalCabecalho = 'Todas as cidades';
    if (filtros.cidade) {
        labelLocalCabecalho = filtros.estado
            ? `${filtros.cidade} · ${filtros.estado}`
            : filtros.cidade;
    } else if (filtros.estado) {
        labelLocalCabecalho = `${obterNomeEstado(filtros.estado)} · ${filtros.estado}`;
    }

    const calloutMatch = (
        <section className="rounded-xl border border-[#d6dec8] bg-sage p-4">
            <span className="grid size-10 place-items-center rounded-lg bg-lime text-forest">
                <Heart size={18} strokeWidth={1.8} />
            </span>
            <h2 className="mt-3 font-display text-2xl tracking-tight text-ink">
                Experimente o Match
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-muted">
                Explore um imóvel de cada vez e salve os que combinam com você.
            </p>
            <Link
                to="/match"
                className="mt-1 inline-flex min-h-10 items-center gap-2 text-sm font-bold text-forest hover:underline"
            >
                Ir para o Modo Match <ArrowRight size={15} />
            </Link>
        </section>
    );

    return (
        <div>
            {/* Hero Editorial */}
            <section className="relative isolate overflow-hidden bg-forest text-white">
                <HeroArchitecture />
                <div className="relative mx-auto max-w-[1440px] px-4 pb-14 pt-9 sm:px-8 sm:pb-16 sm:pt-11 xl:px-12">
                    <p className="mb-4 flex items-center gap-2.5 text-sm font-bold uppercase tracking-[.12em] text-lime">
                        <span className="h-px w-6 bg-lime" />
                        Guia imobiliário regional
                    </p>
                    <h1 className="max-w-[700px] font-display text-[clamp(2.6rem,5.2vw,5rem)] leading-[.99] tracking-[-.055em]">
                        Encontre o seu lugar<span className="text-lime">.</span>
                    </h1>
                    <p className="mt-4 max-w-[530px] text-base leading-relaxed text-[#e0e9dd] sm:text-lg">
                        Imóveis de diferentes imobiliárias e corretores da região, reunidos em uma só busca.
                    </p>
                </div>
            </section>

            <div className="relative mx-auto max-w-[1440px] px-4 sm:px-8 xl:px-12">
                {/* Barra de busca flutuante */}
                <form
                    onSubmit={handleSubmitHero}
                    className="relative -mt-8 grid gap-1.5 rounded-xl border border-line bg-white p-2 shadow-[0_5px_20px_#1933280c] sm:grid-cols-[1fr_1fr_auto] sm:gap-0 sm:p-2.5 lg:grid-cols-[.9fr_1.1fr_auto]"
                >
                    <label className="flex min-w-0 items-center gap-3 rounded-md px-3 sm:border-r sm:border-line">
                        <MapPin size={20} className="shrink-0 text-forest" />
                        <span className="flex min-w-0 flex-1 flex-col pt-1 text-sm font-bold text-ink">
                            Onde você quer morar?
                            <select
                                aria-label="Cidade da busca"
                                value={cidadeHero}
                                onChange={(e) => setCidadeHero(e.target.value)}
                                className="min-h-10 w-full bg-transparent text-sm font-normal text-muted outline-none"
                            >
                                <option value="">
                                    {filtros.estado
                                        ? `Todas as cidades de ${filtros.estado}`
                                        : 'Todas as cidades'}
                                </option>
                                {cidadesDisponiveisHero.map((c) => (
                                    <option key={c} value={c}>
                                        {c}{filtros.estado ? `, ${filtros.estado}` : ''}
                                    </option>
                                ))}
                            </select>
                        </span>
                    </label>

                    <label className="flex min-w-0 items-center gap-3 rounded-md px-3 sm:px-5">
                        <Search size={20} className="shrink-0 text-forest" />
                        <span className="flex min-w-0 flex-1 flex-col pt-1 text-sm font-bold text-ink">
                            O que você procura?
                            <input
                                type="text"
                                placeholder="Bairro, código ou palavra-chave"
                                value={buscaHero}
                                onChange={(e) => setBuscaHero(e.target.value)}
                                className="min-h-10 w-full bg-transparent text-sm font-normal text-ink outline-none placeholder:text-muted"
                            />
                        </span>
                    </label>

                    <button
                        type="submit"
                        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-forest px-5 text-sm font-bold text-white transition-colors hover:bg-forest-hover sm:self-stretch sm:px-6"
                    >
                        <Search size={17} />
                        Buscar imóveis
                    </button>
                </form>

                {/* Barra explícita de seleção de Estado (MG / SP) */}
                <div className="mt-5 flex flex-wrap items-center gap-2 rounded-xl border border-line bg-white p-2.5">
                    <span className="inline-flex items-center gap-1.5 px-2 text-xs font-bold uppercase tracking-wider text-muted">
                        <MapPin size={14} className="text-forest" />
                        Região / Estado:
                    </span>
                    <button
                        type="button"
                        onClick={() => handleSelecionarEstadoRapido('')}
                        className={`min-h-9 rounded-lg border px-3.5 text-xs font-bold transition-colors ${
                            !filtros.estado
                                ? 'border-forest bg-forest text-white'
                                : 'border-line bg-paper text-ink hover:bg-sage'
                        }`}
                    >
                        Todos os Estados
                    </button>
                    {estadosDisponiveis.map((uf) => {
                        const ativo = filtros.estado === uf;
                        const metaEstado = META_ESTADOS[uf];
                        const qtdCidades = obterCidadesDoEstado(opcoesFiltro, uf).length;
                        return (
                            <button
                                key={uf}
                                type="button"
                                onClick={() => handleSelecionarEstadoRapido(uf)}
                                className={`flex min-h-9 items-center gap-1.5 rounded-lg border px-3.5 text-xs font-bold transition-colors ${
                                    ativo
                                        ? 'border-forest bg-forest text-white'
                                        : 'border-line bg-paper text-ink hover:bg-sage'
                                }`}
                            >
                                <span>{metaEstado ? `${metaEstado.nome} (${uf})` : uf}</span>
                                {metaEstado?.regiao && (
                                    <span
                                        className={`hidden rounded-full px-1.5 py-0.5 text-[10px] font-semibold sm:inline ${
                                            ativo
                                                ? 'bg-lime/20 text-lime'
                                                : 'bg-sage text-forest'
                                        }`}
                                    >
                                        {metaEstado.regiao}
                                    </span>
                                )}
                                {qtdCidades > 0 && (
                                    <span
                                        className={`text-[10px] font-bold ${
                                            ativo ? 'text-[#e0e9dd]' : 'text-muted'
                                        }`}
                                    >
                                        · {qtdCidades} cid.
                                    </span>
                                )}
                            </button>
                        );
                    })}
                </div>

                <div className="flex flex-col items-start gap-6 pb-14 pt-7 lg:flex-row xl:gap-8">
                    <Filtros
                        opcoes={opcoesFiltro}
                        filtros={filtros}
                        onAplicar={handleAplicarFiltros}
                        onLimpar={handleLimparFiltros}
                        abertoMobile={abertoMobile}
                        setAbertoMobile={setAbertoMobile}
                        totalResultados={meta.total}
                        extraAposSidebar={calloutMatch}
                    />

                    <main className="w-full min-w-0 flex-1">
                        <div className="mb-5">
                            <div className="flex flex-wrap items-end justify-between gap-3">
                                <div>
                                    <p className="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-muted">
                                        <MapPin size={15} className="text-moss" />
                                        {labelLocalCabecalho}
                                    </p>
                                    <h2 className="font-display text-[clamp(1.9rem,3.2vw,2.75rem)] leading-none tracking-[-.045em] text-ink">
                                        {filtros.tipo || 'Imóveis'} {sufixoModalidade}
                                    </h2>
                                    <p className="mt-2 text-sm text-muted" aria-live="polite">
                                        {loading
                                            ? 'Buscando imóveis...'
                                            : `${meta.total.toLocaleString('pt-BR')} ${meta.total === 1 ? 'imóvel encontrado' : 'imóveis encontrados'}`}
                                    </p>
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setAbertoMobile(true)}
                                        className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-line bg-white px-3.5 text-sm font-bold text-ink transition-colors hover:bg-sage lg:hidden"
                                    >
                                        <SlidersHorizontal size={16} />
                                        Filtros
                                        {chipsAtivos.length > 0 && (
                                            <span className="rounded-full bg-forest px-1.5 py-0.5 text-[11px] font-bold leading-none text-lime">
                                                {chipsAtivos.length}
                                            </span>
                                        )}
                                    </button>

                                    <div className="flex items-center gap-2">
                                        <ArrowUpDown size={15} className="hidden shrink-0 text-muted sm:block" />
                                        <label htmlFor="seletor-ordenar-por" className="sr-only">
                                            Ordenar por
                                        </label>
                                        <select
                                            id="seletor-ordenar-por"
                                            value={filtros.ordenar_por}
                                            onChange={(e) => handleOrdenarPor(e.target.value)}
                                            className="min-h-11 rounded-lg border border-line bg-white px-3 text-sm font-semibold text-ink outline-none focus:border-forest"
                                        >
                                            <option value="">Mais relevantes</option>
                                            <option value="menor_preco">Menor preço</option>
                                            <option value="maior_preco">Maior preço</option>
                                            <option value="maior_area">Maior área (m²)</option>
                                            <option value="menor_area">Menor área (m²)</option>
                                            <option value="recente">Mais recentes</option>
                                        </select>
                                    </div>
                                </div>
                            </div>

                            {chipsAtivos.length > 0 && (
                                <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-line pt-3">
                                    {chipsAtivos.map((chip) => (
                                        <span
                                            key={chip.key}
                                            className="inline-flex items-center gap-1.5 rounded-md border border-[#d6dec8] bg-sage px-2.5 py-1 text-xs font-bold text-forest"
                                        >
                                            {chip.label}
                                            <button
                                                type="button"
                                                onClick={() => removerFiltroIndividual(chip.key)}
                                                className="rounded-full p-0.5 hover:bg-forest/10"
                                                title="Remover filtro"
                                            >
                                                <X size={12} />
                                            </button>
                                        </span>
                                    ))}
                                    <button
                                        type="button"
                                        onClick={handleLimparFiltros}
                                        className="ml-2 text-xs font-bold text-muted underline underline-offset-4 transition-colors hover:text-ink"
                                    >
                                        Limpar todos
                                    </button>
                                </div>
                            )}
                        </div>

                        <GradeResultadosImoveis
                            loading={loading}
                            erro={erro}
                            imoveis={imoveis}
                            onLimparFiltros={handleLimparFiltros}
                        />

                        {!loading && meta.pages > 1 && (
                            <div className="mt-10 flex flex-wrap items-center justify-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => mudarPagina(meta.page - 1)}
                                    disabled={meta.page === 1}
                                    className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-line bg-white px-3.5 text-sm font-bold text-ink transition-colors hover:bg-sage disabled:pointer-events-none disabled:opacity-40"
                                >
                                    <ChevronLeft size={16} /> Anterior
                                </button>

                                {paginasVisiveis[0] > 1 && (
                                    <>
                                        <button
                                            type="button"
                                            onClick={() => mudarPagina(1)}
                                            className="h-10 w-10 rounded-lg border border-line bg-white text-sm font-semibold text-ink hover:bg-sage"
                                        >
                                            1
                                        </button>
                                        {paginasVisiveis[0] > 2 && (
                                            <span className="px-1 text-muted">...</span>
                                        )}
                                    </>
                                )}

                                {paginasVisiveis.map((num) => (
                                    <button
                                        type="button"
                                        key={num}
                                        onClick={() => mudarPagina(num)}
                                        className={`h-10 w-10 rounded-lg border text-sm font-bold transition-colors ${
                                            meta.page === num
                                                ? 'border-forest bg-forest text-white'
                                                : 'border-line bg-white text-ink hover:bg-sage'
                                        }`}
                                    >
                                        {num}
                                    </button>
                                ))}

                                {paginasVisiveis[paginasVisiveis.length - 1] < meta.pages && (
                                    <>
                                        {paginasVisiveis[paginasVisiveis.length - 1] <
                                            meta.pages - 1 && (
                                            <span className="px-1 text-muted">...</span>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => mudarPagina(meta.pages)}
                                            className="h-10 w-10 rounded-lg border border-line bg-white text-sm font-semibold text-ink hover:bg-sage"
                                        >
                                            {meta.pages}
                                        </button>
                                    </>
                                )}

                                <button
                                    type="button"
                                    onClick={() => mudarPagina(meta.page + 1)}
                                    disabled={meta.page === meta.pages}
                                    className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-line bg-white px-3.5 text-sm font-bold text-ink transition-colors hover:bg-sage disabled:pointer-events-none disabled:opacity-40"
                                >
                                    Próxima <ChevronRight size={16} />
                                </button>
                            </div>
                        )}
                    </main>
                </div>
            </div>
        </div>
    );
};

export default Home;