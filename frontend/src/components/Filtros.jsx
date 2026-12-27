import { useState, useMemo, useEffect } from 'react';
import {
    SlidersHorizontal,
    Search,
    MapPin,
    Building2,
    DollarSign,
    BedDouble,
    Sparkles,
    Bath,
    Car,
    Ruler,
    RotateCcw,
    X,
    Camera,
    Database,
    Home as HomeIcon,
    TrendingDown,
    Check,
} from 'lucide-react';
import {
    META_ESTADOS,
    obterEstadosDisponiveis,
    obterCidadesDoEstado,
    obterBairrosDoEscopo,
    obterImobiliariasDoEstado,
} from '../utils/estados';

export const FILTROS_INICIAIS = {
    busca: '',
    modalidade: '',
    estado: '',
    cidade: '',
    bairro: '',
    tipo: '',
    subtipo: '',
    imobiliaria: '',
    preco_min: '',
    preco_max: '',
    area_min: '',
    area_max: '',
    quartos_min: '',
    suites_min: '',
    banheiros_min: '',
    vagas_min: '',
    apenas_com_foto: false,
    apenas_queda_preco: false,
    status: 'ativos',
    ordenar_por: '',
};

const CHAVE_STORAGE_FILTROS = 'crawty_filtros_home';
const CHAVE_STORAGE_PAGINA = 'crawty_pagina_home';
const CHAVE_STORAGE_SCROLL = 'crawty_scroll_home';

let memoriaFiltros = { ...FILTROS_INICIAIS };
let memoriaPagina = 1;
let memoriaScroll = 0;

export const sanitizarFiltros = (filtrosObj) => {
    if (!filtrosObj || typeof filtrosObj !== 'object') {
        return { ...FILTROS_INICIAIS };
    }
    const limpo = { ...FILTROS_INICIAIS };
    for (const chave of Object.keys(FILTROS_INICIAIS)) {
        if (Object.prototype.hasOwnProperty.call(filtrosObj, chave)) {
            const val = filtrosObj[chave];
            if (typeof FILTROS_INICIAIS[chave] === 'boolean') {
                limpo[chave] = Boolean(val);
            } else if (typeof val === 'string' || typeof val === 'number') {
                limpo[chave] = String(val).slice(0, 120);
            }
        }
    }
    if (limpo.ordenar_por === 'recentes') {
        limpo.ordenar_por = 'recente';
    }
    return limpo;
};

export const obterFiltrosSalvos = () => {
    try {
        const salvo = sessionStorage.getItem(CHAVE_STORAGE_FILTROS);
        if (salvo) {
            const parsed = JSON.parse(salvo);
            return sanitizarFiltros(parsed);
        }
    } catch {
        // fallback
    }
    return { ...FILTROS_INICIAIS, ...memoriaFiltros };
};

export const salvarFiltrosSalvos = (novosFiltros) => {
    const seguro = sanitizarFiltros(novosFiltros);
    memoriaFiltros = seguro;
    try {
        sessionStorage.setItem(CHAVE_STORAGE_FILTROS, JSON.stringify(seguro));
    } catch {
        // fallback
    }
};

export const obterPaginaSalva = () => {
    try {
        const salvo = sessionStorage.getItem(CHAVE_STORAGE_PAGINA);
        if (salvo) {
            const num = Number.parseInt(salvo, 10);
            if (!Number.isNaN(num) && num >= 1) return num;
        }
    } catch {
        // fallback
    }
    return memoriaPagina;
};

export const salvarPaginaSalva = (pagina) => {
    const num = Number.parseInt(String(pagina), 10);
    const valida = Number.isNaN(num) || num < 1 ? 1 : Math.min(num, 5000);
    memoriaPagina = valida;
    try {
        sessionStorage.setItem(CHAVE_STORAGE_PAGINA, String(valida));
    } catch {
        // fallback
    }
};

export const obterScrollSalvo = () => {
    try {
        const salvo = sessionStorage.getItem(CHAVE_STORAGE_SCROLL);
        if (salvo) {
            const num = Number.parseInt(salvo, 10);
            if (!Number.isNaN(num) && num >= 0) return Math.min(num, 100000);
        }
    } catch {
        // fallback
    }
    return memoriaScroll;
};

export const salvarScrollSalvo = (pos) => {
    const num = Number.parseInt(String(pos), 10);
    const valida = Number.isNaN(num) || num < 0 ? 0 : Math.min(num, 100000);
    memoriaScroll = valida;
    try {
        sessionStorage.setItem(CHAVE_STORAGE_SCROLL, String(valida));
    } catch {
        // fallback
    }
};

const FAIXAS_PRECO_VENDA = [
    { label: 'Até 250 mil', min: '', max: '250000' },
    { label: '250 a 500 mil', min: '250000', max: '500000' },
    { label: '500 mil a 1M', min: '500000', max: '1000000' },
    { label: '+ de 1 milhão', min: '1000000', max: '' },
];

const FAIXAS_PRECO_ALUGUEL = [
    { label: 'Até R$ 1.200', min: '', max: '1200' },
    { label: 'R$ 1.200 a 2.500', min: '1200', max: '2500' },
    { label: 'R$ 2.500 a 5.000', min: '2500', max: '5000' },
    { label: '+ de R$ 5.000', min: '5000', max: '' },
];

const extrairListaTipos = (valorTipo) =>
    String(valorTipo || '')
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);

const alternarTipoNaString = (valorAtual, tipoClicado) => {
    const lista = extrairListaTipos(valorAtual);
    if (lista.includes(tipoClicado)) {
        return lista.filter((item) => item !== tipoClicado).join(',');
    }
    return [...lista, tipoClicado].join(',');
};

const obterSubtiposDosTipos = (valorTipo, opcoes) => {
    const lista = extrairListaTipos(valorTipo);
    if (lista.length === 0) return opcoes.subtipos || [];
    const conjunto = new Set();
    for (const t of lista) {
        const subtipos = opcoes.subtipos_por_tipo?.[t] || [];
        for (const st of subtipos) {
            conjunto.add(st);
        }
    }
    return Array.from(conjunto).sort((a, b) => a.localeCompare(b));
};

const Filtros = ({
    opcoes,
    filtros,
    setFiltros,
    onAplicar,
    onLimpar,
    abertoMobile,
    setAbertoMobile,
    totalResultados,
    extraAposSidebar = null,
}) => {
    // Mantém estado de rascunho local para que alterações não disparem requisições imediatas
    const [rascunho, setRascunho] = useState(() => ({ ...filtros }));
    const [buscaBairro, setBuscaBairro] = useState('');

    // Sincroniza rascunho sempre que os filtros aplicados mudarem externamente (ex: remoção de chips ou limpar)
    useEffect(() => {
        setRascunho({ ...filtros });
    }, [filtros]);

    // Estados, cidades, bairros e imobiliárias estritamente filtrados pela hierarquia UF -> Cidade -> Bairro
    const estadosDisponiveis = useMemo(() => obterEstadosDisponiveis(opcoes), [opcoes]);

    const cidadesDisponiveis = useMemo(
        () => obterCidadesDoEstado(opcoes, rascunho.estado),
        [opcoes, rascunho.estado]
    );

    const bairrosDisponiveis = useMemo(() => {
        const base = obterBairrosDoEscopo(opcoes, rascunho.estado, rascunho.cidade);
        if (!buscaBairro.trim()) return base;
        const termo = buscaBairro.toLowerCase().trim();
        return base.filter((b) => b.toLowerCase().includes(termo));
    }, [rascunho.estado, rascunho.cidade, opcoes, buscaBairro]);

    const imobiliariasDisponiveis = useMemo(
        () => obterImobiliariasDoEstado(opcoes, rascunho.estado),
        [opcoes, rascunho.estado]
    );

    const tiposSelecionados = useMemo(() => extrairListaTipos(rascunho.tipo), [rascunho.tipo]);

    // Lista de subtipos filtrada pelos tipos selecionados
    const subtiposDisponiveis = useMemo(
        () => obterSubtiposDosTipos(rascunho.tipo, opcoes),
        [rascunho.tipo, opcoes]
    );

    const atualizarCampo = (campo, valor) => {
        setRascunho((prev) => {
            const novo = { ...prev, [campo]: valor };

            if (campo === 'estado') {
                const cidadesNovoEstado = obterCidadesDoEstado(opcoes, valor);
                if (prev.cidade && !cidadesNovoEstado.includes(prev.cidade)) {
                    novo.cidade = '';
                    novo.bairro = '';
                } else if (prev.bairro) {
                    const bairrosNovoEscopo = obterBairrosDoEscopo(opcoes, valor, novo.cidade);
                    if (!bairrosNovoEscopo.includes(prev.bairro)) {
                        novo.bairro = '';
                    }
                }
                const imobsNovoEstado = obterImobiliariasDoEstado(opcoes, valor);
                if (prev.imobiliaria && !imobsNovoEstado.includes(prev.imobiliaria)) {
                    novo.imobiliaria = '';
                }
            }

            if (campo === 'cidade') {
                const bairrosDaNovaCidade = obterBairrosDoEscopo(opcoes, prev.estado, valor);
                if (prev.bairro && !bairrosDaNovaCidade.includes(prev.bairro)) {
                    novo.bairro = '';
                }
            }

            if (campo === 'tipo') {
                const subtiposValidos = obterSubtiposDosTipos(valor, opcoes);
                if (prev.subtipo && !subtiposValidos.includes(prev.subtipo)) {
                    novo.subtipo = '';
                }
            }

            return novo;
        });
    };

    const handleInputChange = (e) => {
        const { name, value, type, checked } = e.target;
        atualizarCampo(name, type === 'checkbox' ? checked : value);
    };

    const aplicarFaixaPreco = (min, max) => {
        setRascunho((prev) => {
            const mesmaFaixa = String(prev.preco_min) === String(min) && String(prev.preco_max) === String(max);
            return {
                ...prev,
                preco_min: mesmaFaixa ? '' : min,
                preco_max: mesmaFaixa ? '' : max,
            };
        });
    };

    const qtdFiltrosAtivosRascunho = useMemo(() => {
        let count = 0;
        Object.entries(rascunho).forEach(([k, v]) => {
            if (k === 'ordenar_por') return;
            if (k === 'status' && v === 'ativos') return;
            if (v !== '' && v !== false && v !== null && v !== undefined) count++;
        });
        return count;
    }, [rascunho]);

    const temAlteracoesPendentes = useMemo(() => {
        const chaves = Object.keys(FILTROS_INICIAIS).filter((k) => k !== 'ordenar_por');
        return chaves.some((k) => String(rascunho[k] ?? '') !== String(filtros[k] ?? ''));
    }, [rascunho, filtros]);

    const handleAplicar = () => {
        if (typeof onAplicar === 'function') {
            onAplicar(rascunho);
        } else if (typeof setFiltros === 'function') {
            setFiltros(rascunho);
        }
        if (abertoMobile && typeof setAbertoMobile === 'function') {
            setAbertoMobile(false);
        }
    };

    const handleLimpar = () => {
        setBuscaBairro('');
        const resetado = { ...FILTROS_INICIAIS, ordenar_por: filtros.ordenar_por };
        setRascunho(resetado);
        if (typeof onLimpar === 'function') {
            onLimpar();
        } else if (typeof setFiltros === 'function') {
            setFiltros(resetado);
        }
        if (abertoMobile && typeof setAbertoMobile === 'function') {
            setAbertoMobile(false);
        }
    };

    const handleKeyDown = (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            handleAplicar();
        }
    };

    const inputClass =
        'w-full min-h-10 px-3 py-2 bg-white border border-line rounded-lg text-sm text-ink placeholder:text-muted/70 focus:border-forest outline-none transition-colors';
    const sectionTitleClass =
        'flex items-center gap-1.5 text-xs font-bold text-ink uppercase tracking-wider mb-2.5';

    const renderSeletorMinimo = (label, icone, campo, opcoesValores = [1, 2, 3, 4]) => {
        const valorAtual = String(rascunho[campo] || '');
        return (
            <div>
                <span className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-muted">
                    {icone}
                    {label}
                </span>
                <div className="grid grid-cols-5 gap-1">
                    <button
                        type="button"
                        onClick={() => atualizarCampo(campo, '')}
                        className={`min-h-9 rounded-md border text-xs font-bold transition-colors ${
                            valorAtual === ''
                                ? 'border-forest bg-forest text-white'
                                : 'border-line bg-paper text-ink hover:bg-sage'
                        }`}
                    >
                        Todos
                    </button>
                    {opcoesValores.map((num) => {
                        const ativo = valorAtual === String(num);
                        return (
                            <button
                                key={num}
                                type="button"
                                onClick={() => atualizarCampo(campo, ativo ? '' : String(num))}
                                className={`min-h-9 rounded-md border text-xs font-bold transition-colors ${
                                    ativo
                                        ? 'border-forest bg-forest text-white'
                                        : 'border-line bg-paper text-ink hover:bg-sage'
                                }`}
                            >
                                {num}+
                            </button>
                        );
                    })}
                </div>
            </div>
        );
    };

    const faixasSugeridas =
        rascunho.modalidade === 'ALUGUEL' ? FAIXAS_PRECO_ALUGUEL : FAIXAS_PRECO_VENDA;

    const conteudoFiltros = (
        <div className="space-y-5">
            {/* Cabeçalho do Painel */}
            <div className="flex items-center justify-between border-b border-line pb-3">
                <div className="flex items-center gap-2">
                    <div className="rounded-lg bg-sage p-2 text-forest">
                        <SlidersHorizontal size={17} />
                    </div>
                    <div>
                        <h2 className="text-base font-bold leading-tight text-ink">Filtros</h2>
                        <p className="text-xs text-muted">
                            {qtdFiltrosAtivosRascunho > 0
                                ? `${qtdFiltrosAtivosRascunho} filtro(s) selecionado(s)`
                                : 'Refine sua busca'}
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    {qtdFiltrosAtivosRascunho > 0 && (
                        <button
                            type="button"
                            onClick={handleLimpar}
                            className="inline-flex min-h-9 items-center gap-1 rounded-md px-2 text-xs font-bold text-muted underline underline-offset-4 transition-colors hover:text-ink"
                        >
                            <RotateCcw size={13} />
                            Limpar
                        </button>
                    )}
                    {abertoMobile && (
                        <button
                            type="button"
                            onClick={() => setAbertoMobile(false)}
                            aria-label="Fechar filtros"
                            className="rounded-lg p-1.5 text-muted hover:bg-sage hover:text-ink lg:hidden"
                        >
                            <X size={20} />
                        </button>
                    )}
                </div>
            </div>

            {/* Botão de Aplicar no Topo da Sidebar (Desktop) */}
            <div className="hidden lg:block">
                <button
                    type="button"
                    onClick={handleAplicar}
                    className={`flex min-h-11 w-full items-center justify-center gap-2 rounded-lg px-4 text-sm font-bold transition-colors ${
                        temAlteracoesPendentes
                            ? 'bg-forest text-white ring-2 ring-lime hover:bg-forest-hover'
                            : 'bg-forest text-white hover:bg-forest-hover'
                    }`}
                >
                    <Check size={16} />
                    {temAlteracoesPendentes ? 'Aplicar alterações' : 'Aplicar filtros'}
                </button>
            </div>

            {/* 1. Finalidade (Comprar / Alugar) */}
            <div>
                <span className={sectionTitleClass}>Finalidade</span>
                <div className="grid grid-cols-3 gap-1 rounded-lg bg-paper p-1 border border-line/60">
                    {[
                        { label: 'Todos', value: '' },
                        { label: 'Comprar', value: 'VENDA' },
                        { label: 'Alugar', value: 'ALUGUEL' },
                    ].map((opt) => {
                        const ativo = rascunho.modalidade === opt.value;
                        return (
                            <button
                                key={opt.value}
                                type="button"
                                onClick={() => atualizarCampo('modalidade', opt.value)}
                                className={`min-h-10 rounded-md text-xs font-bold transition-colors ${
                                    ativo
                                        ? 'bg-forest text-white'
                                        : 'text-ink hover:bg-sage'
                                }`}
                            >
                                {opt.label}
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* 2. Busca por Código, Rua ou Palavra-chave */}
            <div>
                <label htmlFor="filtro-busca" className={sectionTitleClass}>
                    <Search size={14} className="text-forest" />
                    Busca Rápida ou Código
                </label>
                <div className="relative">
                    <input
                        id="filtro-busca"
                        type="text"
                        name="busca"
                        value={rascunho.busca}
                        onChange={handleInputChange}
                        onKeyDown={handleKeyDown}
                        placeholder="Ex: Cód. 1153, rua, condomínio..."
                        className={`${inputClass} pr-8`}
                    />
                    {rascunho.busca && (
                        <button
                            type="button"
                            onClick={() => atualizarCampo('busca', '')}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
                        >
                            <X size={15} />
                        </button>
                    )}
                </div>
            </div>

            {/* 3. Localização (Estado UF -> Cidade -> Bairro com busca) */}
            <div className="space-y-3 border-t border-line pt-4">
                <span className={sectionTitleClass}>
                    <MapPin size={14} className="text-forest" />
                    Localização
                </span>

                <div>
                    <span className="mb-1.5 block text-xs font-medium text-muted">
                        Estado (UF)
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                        <button
                            type="button"
                            onClick={() => atualizarCampo('estado', '')}
                            className={`min-h-9 rounded-md border px-2.5 text-xs font-bold transition-colors ${
                                !rascunho.estado
                                    ? 'border-forest bg-forest text-white'
                                    : 'border-line bg-paper text-ink hover:bg-sage'
                            }`}
                        >
                            Todos
                        </button>
                        {estadosDisponiveis.map((uf) => {
                            const ativo = rascunho.estado === uf;
                            const meta = META_ESTADOS[uf];
                            return (
                                <button
                                    key={uf}
                                    type="button"
                                    onClick={() => atualizarCampo('estado', ativo ? '' : uf)}
                                    title={meta ? `${meta.nome} — ${meta.regiao}` : uf}
                                    className={`min-h-9 rounded-md border px-2.5 text-xs font-bold transition-colors ${
                                        ativo
                                            ? 'border-forest bg-forest text-white'
                                            : 'border-line bg-paper text-ink hover:bg-sage'
                                    }`}
                                >
                                    {meta ? `${uf} • ${meta.nome}` : uf}
                                </button>
                            );
                        })}
                    </div>
                </div>

                <div>
                    <label htmlFor="filtro-cidade" className="mb-1 block text-xs font-medium text-muted">
                        Cidade {rascunho.estado ? `(${rascunho.estado})` : ''}
                    </label>
                    <select
                        id="filtro-cidade"
                        name="cidade"
                        value={rascunho.cidade}
                        onChange={handleInputChange}
                        className={inputClass}
                    >
                        <option value="">
                            {rascunho.estado
                                ? `Todas as Cidades de ${rascunho.estado} (${cidadesDisponiveis.length})`
                                : `Todas as Cidades (${cidadesDisponiveis.length})`}
                        </option>
                        {cidadesDisponiveis.map((c) => (
                            <option key={c} value={c}>
                                {c}
                            </option>
                        ))}
                    </select>
                </div>

                <div>
                    <div className="mb-1 flex items-center justify-between">
                        <label htmlFor="filtro-bairro" className="block text-xs font-medium text-muted">
                            Bairro / Loteamento
                        </label>
                        <span className="text-[11px] text-muted">
                            {bairrosDisponiveis.length} opções
                        </span>
                    </div>

                    {/* Filtro rápido de bairros caso a lista seja grande */}
                    <div className="relative mb-1.5">
                        <input
                            type="text"
                            aria-label="Filtrar nome do bairro"
                            value={buscaBairro}
                            onChange={(e) => setBuscaBairro(e.target.value)}
                            placeholder="Filtrar nome do bairro..."
                            className="w-full rounded-lg border border-line bg-paper px-2.5 py-1.5 text-xs text-ink outline-none placeholder:text-muted/70 focus:border-forest focus:bg-white"
                        />
                        {buscaBairro && (
                            <button
                                type="button"
                                onClick={() => setBuscaBairro('')}
                                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
                            >
                                <X size={13} />
                            </button>
                        )}
                    </div>

                    <select
                        id="filtro-bairro"
                        name="bairro"
                        value={rascunho.bairro}
                        onChange={handleInputChange}
                        className={inputClass}
                    >
                        <option value="">
                            {rascunho.cidade
                                ? `Todos em ${rascunho.cidade}`
                                : 'Todos os Bairros'}
                        </option>
                        {bairrosDisponiveis.map((b) => (
                            <option key={b} value={b}>
                                {b}
                            </option>
                        ))}
                    </select>
                </div>
            </div>

            {/* 4. Tipo e Subtipo de Imóvel */}
            <div className="space-y-3 border-t border-line pt-4">
                <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-ink">
                        <HomeIcon size={14} className="text-forest" />
                        Tipo de Imóvel
                    </span>
                    <span className="text-[11px] text-muted">Múltipla</span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                    <button
                        type="button"
                        onClick={() => atualizarCampo('tipo', '')}
                        className={`min-h-9 rounded-md border px-2.5 text-xs font-semibold transition-colors ${
                            tiposSelecionados.length === 0
                                ? 'border-forest bg-sage font-bold text-forest'
                                : 'border-line bg-white text-ink hover:bg-paper'
                        }`}
                    >
                        Todos
                    </button>
                    {(opcoes.tipos || []).map((t) => {
                        const ativo = tiposSelecionados.includes(t);
                        return (
                            <button
                                key={t}
                                type="button"
                                onClick={() =>
                                    atualizarCampo('tipo', alternarTipoNaString(rascunho.tipo, t))
                                }
                                className={`min-h-9 rounded-md border px-2.5 text-xs font-semibold transition-colors ${
                                    ativo
                                        ? 'border-forest bg-sage font-bold text-forest'
                                        : 'border-line bg-white text-ink hover:bg-paper'
                                }`}
                            >
                                {t}
                            </button>
                        );
                    })}
                </div>

                {subtiposDisponiveis.length > 0 && (
                    <div>
                        <label htmlFor="filtro-subtipo" className="mb-1 block text-xs font-medium text-muted">
                            Subtipo / Categoria Específica
                        </label>
                        <select
                            id="filtro-subtipo"
                            name="subtipo"
                            value={rascunho.subtipo}
                            onChange={handleInputChange}
                            className={inputClass}
                        >
                            <option value="">
                                {tiposSelecionados.length > 0
                                    ? `Todos os subtipos (${tiposSelecionados.join(' + ')})`
                                    : 'Todos os Subtipos'}
                            </option>
                            {subtiposDisponiveis.map((st) => (
                                <option key={st} value={st}>
                                    {st}
                                </option>
                            ))}
                        </select>
                    </div>
                )}
            </div>

            {/* 5. Faixa de Preço */}
            <div className="space-y-3 border-t border-line pt-4">
                <span className={sectionTitleClass}>
                    <DollarSign size={14} className="text-forest" />
                    Faixa de Preço (R$)
                </span>

                <div className="grid grid-cols-2 gap-2">
                    <div>
                        <label htmlFor="filtro-preco-min" className="mb-1 block text-[11px] font-medium text-muted">
                            Mínimo (R$)
                        </label>
                        <input
                            id="filtro-preco-min"
                            type="number"
                            name="preco_min"
                            min="0"
                            step="500"
                            value={rascunho.preco_min}
                            onChange={handleInputChange}
                            onKeyDown={handleKeyDown}
                            placeholder="R$ Mín"
                            className={inputClass}
                        />
                    </div>
                    <div>
                        <label htmlFor="filtro-preco-max" className="mb-1 block text-[11px] font-medium text-muted">
                            Máximo (R$)
                        </label>
                        <input
                            id="filtro-preco-max"
                            type="number"
                            name="preco_max"
                            min="0"
                            step="500"
                            value={rascunho.preco_max}
                            onChange={handleInputChange}
                            onKeyDown={handleKeyDown}
                            placeholder="R$ Máx"
                            className={inputClass}
                        />
                    </div>
                </div>

                {/* Sugestões rápidas de preço */}
                <div className="flex flex-wrap gap-1.5">
                    {faixasSugeridas.map((f) => {
                        const selecionada =
                            String(rascunho.preco_min) === f.min &&
                            String(rascunho.preco_max) === f.max;
                        return (
                            <button
                                key={f.label}
                                type="button"
                                onClick={() => aplicarFaixaPreco(f.min, f.max)}
                                className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                                    selecionada
                                        ? 'border-forest bg-sage text-forest'
                                        : 'border-line bg-paper text-muted hover:bg-sage hover:text-ink'
                                }`}
                            >
                                {f.label}
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* 6. Características (Quartos, Suítes, Banheiros, Vagas) */}
            <div className="space-y-3.5 border-t border-line pt-4">
                <span className={sectionTitleClass}>Características do Imóvel</span>

                {renderSeletorMinimo(
                    'Quartos',
                    <BedDouble size={14} className="text-forest" />,
                    'quartos_min',
                    [1, 2, 3, 4]
                )}

                {renderSeletorMinimo(
                    'Suítes',
                    <Sparkles size={14} className="text-forest" />,
                    'suites_min',
                    [1, 2, 3, 4]
                )}

                {renderSeletorMinimo(
                    'Banheiros',
                    <Bath size={14} className="text-forest" />,
                    'banheiros_min',
                    [1, 2, 3, 4]
                )}

                {renderSeletorMinimo(
                    'Vagas de Garagem',
                    <Car size={14} className="text-forest" />,
                    'vagas_min',
                    [1, 2, 3, 4]
                )}
            </div>

            {/* 7. Área (m²) */}
            <div className="space-y-2.5 border-t border-line pt-4">
                <span className={sectionTitleClass}>
                    <Ruler size={14} className="text-forest" />
                    Área (m²)
                </span>
                <div className="grid grid-cols-2 gap-2">
                    <div>
                        <label htmlFor="filtro-area-min" className="mb-1 block text-[11px] font-medium text-muted">
                            Mínima (m²)
                        </label>
                        <input
                            id="filtro-area-min"
                            type="number"
                            name="area_min"
                            min="0"
                            value={rascunho.area_min}
                            onChange={handleInputChange}
                            onKeyDown={handleKeyDown}
                            placeholder="Ex: 60"
                            className={inputClass}
                        />
                    </div>
                    <div>
                        <label htmlFor="filtro-area-max" className="mb-1 block text-[11px] font-medium text-muted">
                            Máxima (m²)
                        </label>
                        <input
                            id="filtro-area-max"
                            type="number"
                            name="area_max"
                            min="0"
                            value={rascunho.area_max}
                            onChange={handleInputChange}
                            onKeyDown={handleKeyDown}
                            placeholder="Ex: 300"
                            className={inputClass}
                        />
                    </div>
                </div>
            </div>

            {/* 8. Imobiliária & Opções Extras */}
            <div className="space-y-3 border-t border-line pt-4">
                <span className={sectionTitleClass}>
                    <Building2 size={14} className="text-forest" />
                    Fonte &amp; Preferências
                </span>

                <div>
                    <label htmlFor="filtro-imobiliaria" className="mb-1 block text-xs font-medium text-muted">
                        Imobiliária
                    </label>
                    <select
                        id="filtro-imobiliaria"
                        name="imobiliaria"
                        value={rascunho.imobiliaria}
                        onChange={handleInputChange}
                        className={inputClass}
                    >
                        <option value="">
                            {rascunho.estado
                                ? `Todas de ${rascunho.estado} (${imobiliariasDisponiveis.length})`
                                : `Todas as Imobiliárias (${imobiliariasDisponiveis.length})`}
                        </option>
                        {imobiliariasDisponiveis.map((imo) => (
                            <option key={imo} value={imo}>
                                {imo}
                            </option>
                        ))}
                    </select>
                </div>

                <div>
                    <label htmlFor="filtro-status" className="mb-1 flex items-center gap-1.5 text-xs font-medium text-muted">
                        <Database size={13} className="text-moss" />
                        Disponibilidade do Anúncio
                    </label>
                    <select
                        id="filtro-status"
                        name="status"
                        value={rascunho.status || 'ativos'}
                        onChange={handleInputChange}
                        className={inputClass}
                    >
                        <option value="ativos">Apenas Anúncios Ativos</option>
                        <option value="descontinuados">Histórico (Retirados do Ar)</option>
                        <option value="todos">Todos (Ativos + Histórico)</option>
                    </select>
                </div>

                <label
                    htmlFor="filtro-apenas-com-foto"
                    className="flex cursor-pointer items-center justify-between rounded-lg border border-line bg-paper p-3 transition-colors hover:bg-sage"
                >
                    <span className="flex items-center gap-2 text-xs font-semibold text-ink">
                        <Camera size={15} className="text-forest" />
                        Apenas imóveis com fotos
                    </span>
                    <input
                        id="filtro-apenas-com-foto"
                        type="checkbox"
                        name="apenas_com_foto"
                        checked={Boolean(rascunho.apenas_com_foto)}
                        onChange={handleInputChange}
                        className="h-4 w-4 rounded border-line accent-[#13362d]"
                    />
                </label>

                <label
                    htmlFor="filtro-apenas-queda-preco"
                    className="flex cursor-pointer items-center justify-between rounded-lg border border-[#e6d4a8] bg-[#f7eedb]/70 p-3 transition-colors hover:bg-[#f7eedb]"
                >
                    <span className="flex items-center gap-2 text-xs font-semibold text-[#774708]">
                        <TrendingDown size={15} className="text-[#774708]" />
                        Apenas com redução de preço
                    </span>
                    <input
                        id="filtro-apenas-queda-preco"
                        type="checkbox"
                        name="apenas_queda_preco"
                        checked={Boolean(rascunho.apenas_queda_preco)}
                        onChange={handleInputChange}
                        className="h-4 w-4 rounded border-[#e6d4a8] accent-[#774708]"
                    />
                </label>
            </div>

            {/* Botão de Aplicar no Rodapé da Sidebar (Desktop) */}
            <div className="hidden pt-2 lg:block">
                <button
                    type="button"
                    onClick={handleAplicar}
                    className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-forest px-4 text-sm font-bold text-white transition-colors hover:bg-forest-hover"
                >
                    <Check size={16} />
                    Aplicar filtros
                </button>
            </div>
        </div>
    );

    return (
        <>
            {/* Sidebar Desktop */}
            <aside className="hidden w-72 flex-shrink-0 lg:block xl:w-80">
                <div className="custom-scrollbar sticky top-[86px] max-h-[calc(100vh-6.5rem)] space-y-4 overflow-y-auto pb-2">
                    <div className="rounded-xl border border-line bg-white p-4 sm:p-5">
                        {conteudoFiltros}
                    </div>
                    {extraAposSidebar}
                </div>
            </aside>

            {/* Drawer Mobile */}
            {abertoMobile && (
                <div className="fixed inset-0 z-50 flex lg:hidden">
                    <button
                        type="button"
                        aria-label="Fechar painel de filtros"
                        className="fixed inset-0 h-full w-full cursor-default border-0 bg-ink/55 backdrop-blur-sm transition-opacity"
                        onClick={() => setAbertoMobile(false)}
                    />
                    <div className="relative z-10 ml-auto flex h-full w-full max-w-sm flex-col bg-paper shadow-2xl">
                        <div className="flex-1 overflow-y-auto p-5">{conteudoFiltros}</div>
                        <div className="flex gap-2 border-t border-line bg-white p-4">
                            <button
                                type="button"
                                onClick={handleLimpar}
                                className="min-h-11 rounded-lg border border-line bg-white px-4 text-sm font-bold text-ink transition-colors hover:bg-sage"
                            >
                                Limpar
                            </button>
                            <button
                                type="button"
                                onClick={handleAplicar}
                                className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-forest text-sm font-bold text-white transition-colors hover:bg-forest-hover"
                            >
                                <Check size={18} />
                                Aplicar filtros
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
};

export default Filtros;
