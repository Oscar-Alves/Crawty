import { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
    Flame,
    Heart,
    X,
    SlidersHorizontal,
    MapPin,
    Bed,
    Bath,
    Car,
    Maximize,
    ExternalLink,
    ChevronLeft,
    ChevronRight,
    Trash2,
    Sparkles,
    RotateCcw,
    TrendingDown,
    Building2,
    Eye,
    CheckCircle2,
} from 'lucide-react';
import { getFiltros, getImoveis, getImovelDetalhes, registrarCliqueLead } from '../services/api';
import { normalizarUrlFoto } from '../utils/imagem';
import {
    lerIdsMatchesCookie,
    adicionarMatchCookie,
    removerMatchCookie,
    limparTodosMatchesCookie,
    obterImovelCacheMemoria,
    salvarImovelCacheMemoria,
} from '../utils/cookiesMatch';
import {
    obterNomeEstado,
    obterEstadosDisponiveis,
    obterCidadesDoEstado,
    obterBairrosDoEscopo,
    inferirEstadoPelaCidade,
} from '../utils/estados';

const IMAGEM_PLACEHOLDER = 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=900&q=80';

const PREFERENCIAS_INICIAIS = {
    modalidade: 'VENDA',
    estado: 'MG',
    cidade: 'São João del Rei',
    bairro: '',
    tipo: '',
    preco_max: '',
    quartos_min: '',
    banheiros_min: '',
    vagas_min: '',
    ordenar_por: 'mais_relevantes',
};

const FAIXAS_ORCAMENTO_VENDA = [
    { label: 'Sem limite', valor: '' },
    { label: 'Até R$ 300 mil', valor: '300000' },
    { label: 'Até R$ 500 mil', valor: '500000' },
    { label: 'Até R$ 800 mil', valor: '800000' },
    { label: 'Até R$ 1,2 mi', valor: '1200000' },
];

const FAIXAS_ORCAMENTO_ALUGUEL = [
    { label: 'Sem limite', valor: '' },
    { label: 'Até R$ 1.200', valor: '1200' },
    { label: 'Até R$ 2.000', valor: '2000' },
    { label: 'Até R$ 3.500', valor: '3500' },
    { label: 'Até R$ 5.000', valor: '5000' },
];

const OPCOES_QUARTOS = [
    { label: 'Qualquer', valor: '' },
    { label: '1+', valor: '1' },
    { label: '2+', valor: '2' },
    { label: '3+', valor: '3' },
    { label: '4+', valor: '4' },
];

const OPCOES_BANHEIROS = [
    { label: 'Qualquer', valor: '' },
    { label: '1+', valor: '1' },
    { label: '2+', valor: '2' },
    { label: '3+', valor: '3' },
];

const OPCOES_VAGAS = [
    { label: 'Qualquer', valor: '' },
    { label: '1+', valor: '1' },
    { label: '2+', valor: '2' },
];

const formatarMoeda = (valor) => {
    if (!valor || Number(valor) <= 0) return 'Sob Consulta';
    return new Intl.NumberFormat('pt-BR', {
        style: 'currency',
        currency: 'BRL',
        maximumFractionDigits: 0,
    }).format(valor);
};

const extrairListaBairros = (valorBairro) =>
    String(valorBairro || '')
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);

const calcularPercentualQueda = (imovel) => {
    const atual = Number(imovel?.preco || 0);
    const anterior = Number(imovel?.preco_anterior || 0);
    if (anterior <= 0 || atual <= 0 || anterior <= atual) return 0;
    return Math.round(((anterior - atual) / anterior) * 100);
};

const obterAreaExibicao = (imovel) => {
    return imovel?.area_util || imovel?.area_total || imovel?.area_construida || 0;
};

const montarParametrosBuscaMatch = (preferencias, pagina) => ({
    page: pagina,
    limit: 24,
    status: 'ativos',
    apenas_com_foto: true,
    modalidade: preferencias.modalidade,
    estado: preferencias.estado,
    cidade: preferencias.cidade,
    bairro: preferencias.bairro,
    tipo: preferencias.tipo,
    preco_max: preferencias.preco_max,
    quartos_min: preferencias.quartos_min,
    banheiros_min: preferencias.banheiros_min,
    vagas_min: preferencias.vagas_min,
    ordenar_por: preferencias.ordenar_por,
});

const BarraSuperiorMatch = ({
    etapa,
    totalMatches,
    onVoltarPreferencias,
    onAbrirGavetaMatches,
}) => (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
            <p className="mb-2 text-sm font-bold uppercase tracking-[.12em] text-muted">
                Um imóvel de cada vez
            </p>
            <h1 className="font-display text-4xl leading-[1.06] tracking-[-.04em] text-ink md:text-5xl">
                Modo Match
            </h1>
            <p className="mt-2.5 text-sm text-muted sm:text-base">
                {etapa === 'preferencias'
                    ? 'Defina o perfil do imóvel ideal antes de começar a explorar os cards.'
                    : 'Avalie cada imóvel: dê Match para salvar nos seus favoritos ou passe para o próximo.'}
            </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
            {etapa === 'deck' && (
                <button
                    type="button"
                    onClick={onVoltarPreferencias}
                    className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-line bg-white px-4 text-sm font-bold text-ink transition-colors hover:bg-sage"
                >
                    <SlidersHorizontal size={16} className="text-forest" />
                    <span>Preferências</span>
                </button>
            )}

            <button
                type="button"
                onClick={onAbrirGavetaMatches}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-line bg-white px-4 text-sm font-bold text-ink transition-colors hover:bg-sage"
            >
                <Heart size={16} className="text-forest" fill={totalMatches > 0 ? 'currentColor' : 'none'} />
                <span>Meus matches ({totalMatches})</span>
            </button>
        </div>
    </div>
);

const TelaPreferenciasMatch = ({
    preferencias,
    opcoesBanco,
    onAtualizarCampo,
    onIniciarDeck,
    onResetarPreferencias,
}) => {
    const [buscaBairro, setBuscaBairro] = useState('');

    const estadosDisponiveis = useMemo(
        () => obterEstadosDisponiveis(opcoesBanco),
        [opcoesBanco]
    );

    const cidadesDisponiveis = useMemo(
        () => obterCidadesDoEstado(opcoesBanco, preferencias.estado),
        [opcoesBanco, preferencias.estado]
    );

    const bairrosDisponiveis = useMemo(
        () => obterBairrosDoEscopo(opcoesBanco, preferencias.estado, preferencias.cidade),
        [opcoesBanco, preferencias.estado, preferencias.cidade]
    );

    const bairrosSelecionados = useMemo(
        () => extrairListaBairros(preferencias.bairro),
        [preferencias.bairro]
    );

    const bairrosFiltrados = useMemo(() => {
        const termo = buscaBairro.trim().toLowerCase();
        if (!termo) return bairrosDisponiveis;
        return bairrosDisponiveis.filter((b) => b.toLowerCase().includes(termo));
    }, [bairrosDisponiveis, buscaBairro]);

    const alternarBairro = (bairroItem) => {
        const novaLista = bairrosSelecionados.includes(bairroItem)
            ? bairrosSelecionados.filter((b) => b !== bairroItem)
            : [...bairrosSelecionados, bairroItem];
        onAtualizarCampo('bairro', novaLista.join(','));
    };

    const limparBairros = () => {
        onAtualizarCampo('bairro', '');
        setBuscaBairro('');
    };

    const faixasOrcamento =
        preferencias.modalidade === 'ALUGUEL' ? FAIXAS_ORCAMENTO_ALUGUEL : FAIXAS_ORCAMENTO_VENDA;

    const tiposDisponiveis = opcoesBanco.tipos?.length
        ? opcoesBanco.tipos
        : ['Casa', 'Apartamento', 'Terreno', 'Comercial', 'Rural', 'Kitnet'];

    const selecionarModalidade = (novaModalidade) => {
        onAtualizarCampo('modalidade', novaModalidade);
        onAtualizarCampo('preco_max', '');
    };

    const selecionarEstado = (novoEstado) => {
        onAtualizarCampo('estado', novoEstado);
        const cidadesValidas = obterCidadesDoEstado(opcoesBanco, novoEstado);
        if (preferencias.cidade && !cidadesValidas.includes(preferencias.cidade)) {
            onAtualizarCampo('cidade', '');
            onAtualizarCampo('bairro', '');
        }
    };

    const selecionarCidade = (novaCidade) => {
        if (novaCidade && !preferencias.estado) {
            const ufInferida = inferirEstadoPelaCidade(opcoesBanco, novaCidade);
            if (ufInferida) {
                onAtualizarCampo('estado', ufInferida);
            }
        }
        onAtualizarCampo('cidade', novaCidade);
        onAtualizarCampo('bairro', '');
    };

    return (
        <div className="mx-auto max-w-2xl overflow-hidden rounded-xl border border-line bg-white">
            <div className="bg-forest p-6 text-white sm:p-8">
                <p className="text-sm font-bold uppercase tracking-[.12em] text-lime">
                    01 / Preferências
                </p>
                <h2 className="mt-2 font-display text-3xl">
                    Como é o seu próximo imóvel?
                </h2>
                <p className="mt-1.5 text-sm text-[#e0e9dd]">
                    Personalize seus filtros abaixo. Vamos montar uma fila exclusiva de imóveis com fotos que combinam com você.
                </p>
            </div>

            <div className="space-y-6 p-5 sm:p-8">
                {/* Finalidade */}
                <div>
                    <span className="mb-2 block text-sm font-bold text-ink">
                        Finalidade
                    </span>
                    <div className="grid grid-cols-3 gap-1 rounded-lg border border-line/60 bg-paper p-1">
                        {[
                            { label: 'Comprar', valor: 'VENDA' },
                            { label: 'Alugar', valor: 'ALUGUEL' },
                            { label: 'Ambos', valor: '' },
                        ].map((item) => {
                            const ativo = preferencias.modalidade === item.valor;
                            const classeBotao = ativo
                                ? 'bg-forest text-white font-bold'
                                : 'text-ink hover:bg-sage font-bold';
                            return (
                                <button
                                    key={item.label}
                                    type="button"
                                    onClick={() => selecionarModalidade(item.valor)}
                                    className={`min-h-11 rounded-md px-3 text-sm transition-colors ${classeBotao}`}
                                >
                                    {item.label}
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Localização (Estado UF -> Cidade -> Bairro) */}
                <div className="space-y-4">
                    <div>
                        <label
                            htmlFor="match-select-estado"
                            className="mb-1.5 block text-sm font-bold text-ink"
                        >
                            Estado (UF)
                        </label>
                        <select
                            id="match-select-estado"
                            value={preferencias.estado}
                            onChange={(e) => selecionarEstado(e.target.value)}
                            className="min-h-11 w-full rounded-lg border border-line bg-white px-3 text-sm text-ink focus:border-forest focus:outline-none"
                        >
                            <option value="">
                                Todos os Estados ({estadosDisponiveis.length})
                            </option>
                            {estadosDisponiveis.map((uf) => (
                                <option key={uf} value={uf}>
                                    {obterNomeEstado(uf)} ({uf})
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="space-y-4">
                        <div>
                            <label
                                htmlFor="match-select-cidade"
                                className="mb-1.5 block text-sm font-bold text-ink"
                            >
                                Cidade {preferencias.estado ? `(${preferencias.estado})` : ''}
                            </label>
                            <select
                                id="match-select-cidade"
                                value={preferencias.cidade}
                                onChange={(e) => {
                                    selecionarCidade(e.target.value);
                                    setBuscaBairro('');
                                }}
                                className="min-h-11 w-full rounded-lg border border-line bg-white px-3 text-sm text-ink focus:border-forest focus:outline-none"
                            >
                                <option value="">
                                    {preferencias.estado
                                        ? `Todas as cidades de ${preferencias.estado} (${cidadesDisponiveis.length})`
                                        : `Todas as cidades (${cidadesDisponiveis.length})`}
                                </option>
                                {cidadesDisponiveis.map((cid) => (
                                    <option key={cid} value={cid}>
                                        {cid}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                                <label
                                    htmlFor="match-busca-bairro"
                                    className="text-sm font-bold text-ink"
                                >
                                    Bairros de preferência{' '}
                                    <span className="font-normal text-muted">(opcional · múltipla escolha)</span>
                                </label>
                                {bairrosSelecionados.length > 0 && (
                                    <button
                                        type="button"
                                        onClick={limparBairros}
                                        className="text-xs font-bold text-forest underline underline-offset-4 hover:text-ink"
                                    >
                                        Limpar ({bairrosSelecionados.length})
                                    </button>
                                )}
                            </div>

                            {bairrosSelecionados.length > 0 && (
                                <div className="mb-2 flex flex-wrap gap-1.5">
                                    {bairrosSelecionados.map((b) => (
                                        <span
                                            key={b}
                                            className="inline-flex items-center gap-1 rounded-md border border-forest bg-sage px-2.5 py-1 text-xs font-bold text-forest"
                                        >
                                            {b}
                                            <button
                                                type="button"
                                                onClick={() => alternarBairro(b)}
                                                aria-label={`Remover bairro ${b}`}
                                                className="rounded-full p-0.5 hover:bg-forest/10"
                                            >
                                                <X size={12} />
                                            </button>
                                        </span>
                                    ))}
                                </div>
                            )}

                            <div className="relative mb-2">
                                <input
                                    id="match-busca-bairro"
                                    type="text"
                                    value={buscaBairro}
                                    onChange={(e) => setBuscaBairro(e.target.value)}
                                    placeholder="Filtrar nome do bairro..."
                                    className="min-h-10 w-full rounded-lg border border-line bg-paper px-3 pr-8 text-sm text-ink placeholder:text-muted/70 focus:border-forest focus:bg-white focus:outline-none"
                                />
                                {buscaBairro && (
                                    <button
                                        type="button"
                                        onClick={() => setBuscaBairro('')}
                                        aria-label="Limpar busca de bairro"
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
                                    >
                                        <X size={14} />
                                    </button>
                                )}
                            </div>

                            <div className="custom-scrollbar max-h-48 overflow-y-auto rounded-lg border border-line bg-paper p-2">
                                <div className="flex flex-wrap gap-1.5">
                                    <button
                                        type="button"
                                        onClick={limparBairros}
                                        className={`min-h-9 rounded-md border px-2.5 text-xs transition-colors ${
                                            bairrosSelecionados.length === 0
                                                ? 'border-forest bg-forest font-bold text-white'
                                                : 'border-line bg-white text-ink hover:bg-sage'
                                        }`}
                                    >
                                        Todos os bairros
                                    </button>
                                    {bairrosFiltrados.map((b) => {
                                        const ativo = bairrosSelecionados.includes(b);
                                        return (
                                            <button
                                                key={b}
                                                type="button"
                                                onClick={() => alternarBairro(b)}
                                                className={`min-h-9 rounded-md border px-2.5 text-xs transition-colors ${
                                                    ativo
                                                        ? 'border-forest bg-sage font-bold text-forest'
                                                        : 'border-line bg-white text-ink hover:bg-sage/60'
                                                }`}
                                            >
                                                {b}
                                            </button>
                                        );
                                    })}
                                    {bairrosFiltrados.length === 0 && (
                                        <span className="px-2 py-1 text-xs text-muted">
                                            Nenhum bairro encontrado para &ldquo;{buscaBairro}&rdquo;.
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Tipo de Imóvel */}
                <div className="border-t border-line pt-5">
                    <span className="mb-2 block text-sm font-bold text-ink">
                        Tipo de imóvel
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                        <button
                            type="button"
                            onClick={() => onAtualizarCampo('tipo', '')}
                            className={`min-h-10 rounded-md border px-3 text-sm transition-colors ${
                                preferencias.tipo === ''
                                    ? 'border-forest bg-sage font-bold text-forest'
                                    : 'border-line bg-white text-ink hover:bg-paper'
                            }`}
                        >
                            Todos os tipos
                        </button>
                        {tiposDisponiveis.map((tipoItem) => {
                            const listaTipos = String(preferencias.tipo || '')
                                .split(',')
                                .map((item) => item.trim())
                                .filter(Boolean);
                            const selecionado = listaTipos.includes(tipoItem);
                            const classeChip = selecionado
                                ? 'border-forest bg-sage font-bold text-forest'
                                : 'border-line bg-white text-ink hover:bg-paper';
                            const alternarTipoMatch = () => {
                                const novaLista = selecionado
                                    ? listaTipos.filter((item) => item !== tipoItem)
                                    : [...listaTipos, tipoItem];
                                onAtualizarCampo('tipo', novaLista.join(','));
                            };
                            return (
                                <button
                                    key={tipoItem}
                                    type="button"
                                    onClick={alternarTipoMatch}
                                    className={`min-h-10 rounded-md border px-3 text-sm transition-colors ${classeChip}`}
                                >
                                    {tipoItem}
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Orçamento Máximo */}
                <div className="border-t border-line pt-5">
                    <label
                        htmlFor="match-input-preco-max"
                        className="mb-2 block text-sm font-bold text-ink"
                    >
                        Orçamento máximo (R$)
                    </label>
                    <div className="mb-3 flex flex-wrap gap-1.5">
                        {faixasOrcamento.map((faixa) => {
                            const ativo = String(preferencias.preco_max) === faixa.valor;
                            const classeFaixa = ativo
                                ? 'border-forest bg-sage text-forest font-bold'
                                : 'border-line bg-paper text-muted hover:bg-sage hover:text-ink font-semibold';
                            return (
                                <button
                                    key={faixa.label}
                                    type="button"
                                    onClick={() => onAtualizarCampo('preco_max', faixa.valor)}
                                    className={`rounded-md border px-3 py-1.5 text-xs transition-colors ${classeFaixa}`}
                                >
                                    {faixa.label}
                                </button>
                            );
                        })}
                    </div>
                    <input
                        id="match-input-preco-max"
                        type="number"
                        min="0"
                        step="1000"
                        placeholder="Ou digite um valor máximo personalizado (ex: 450000)"
                        value={preferencias.preco_max}
                        onChange={(e) => onAtualizarCampo('preco_max', e.target.value)}
                        className="min-h-11 w-full rounded-lg border border-line bg-white px-3 text-sm text-ink placeholder:text-muted/70 focus:border-forest focus:outline-none"
                    />
                </div>

                {/* Quartos, Banheiros e Vagas */}
                <div className="grid grid-cols-1 gap-4 border-t border-line pt-5 sm:grid-cols-3">
                    <div>
                        <span className="mb-2 block text-sm font-bold text-ink">
                            Quartos
                        </span>
                        <div className="flex gap-1">
                            {OPCOES_QUARTOS.map((op) => {
                                const ativo = preferencias.quartos_min === op.valor;
                                return (
                                    <button
                                        key={op.label}
                                        type="button"
                                        onClick={() => onAtualizarCampo('quartos_min', op.valor)}
                                        className={`min-h-10 flex-1 rounded-md border text-xs font-bold transition-colors ${
                                            ativo
                                                ? 'border-forest bg-forest text-white'
                                                : 'border-line bg-paper text-ink hover:bg-sage'
                                        }`}
                                    >
                                        {op.label}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    <div>
                        <span className="mb-2 block text-sm font-bold text-ink">
                            Banheiros
                        </span>
                        <div className="flex gap-1">
                            {OPCOES_BANHEIROS.map((op) => {
                                const ativo = preferencias.banheiros_min === op.valor;
                                return (
                                    <button
                                        key={op.label}
                                        type="button"
                                        onClick={() => onAtualizarCampo('banheiros_min', op.valor)}
                                        className={`min-h-10 flex-1 rounded-md border text-xs font-bold transition-colors ${
                                            ativo
                                                ? 'border-forest bg-forest text-white'
                                                : 'border-line bg-paper text-ink hover:bg-sage'
                                        }`}
                                    >
                                        {op.label}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    <div>
                        <span className="mb-2 block text-sm font-bold text-ink">
                            Vagas
                        </span>
                        <div className="flex gap-1">
                            {OPCOES_VAGAS.map((op) => {
                                const ativo = preferencias.vagas_min === op.valor;
                                return (
                                    <button
                                        key={op.label}
                                        type="button"
                                        onClick={() => onAtualizarCampo('vagas_min', op.valor)}
                                        className={`min-h-10 flex-1 rounded-md border text-xs font-bold transition-colors ${
                                            ativo
                                                ? 'border-forest bg-forest text-white'
                                                : 'border-line bg-paper text-ink hover:bg-sage'
                                        }`}
                                    >
                                        {op.label}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>

                {/* Ordenação */}
                <div>
                    <label
                        htmlFor="match-select-ordem"
                        className="mb-1.5 block text-sm font-bold text-ink"
                    >
                        Ordem de apresentação
                    </label>
                    <select
                        id="match-select-ordem"
                        value={preferencias.ordenar_por}
                        onChange={(e) => onAtualizarCampo('ordenar_por', e.target.value)}
                        className="min-h-11 w-full rounded-lg border border-line bg-white px-3 text-sm text-ink focus:border-forest focus:outline-none sm:w-72"
                    >
                        <option value="mais_relevantes">Mais relevantes &amp; destaques</option>
                        <option value="recente">Mais recentes primeiro</option>
                        <option value="preco_asc">Menor preço primeiro</option>
                        <option value="area_desc">Maior área útil primeiro</option>
                    </select>
                </div>

                {/* Botões de Ação */}
                <div className="flex flex-col items-center justify-between gap-3 border-t border-line pt-5 sm:flex-row">
                    <button
                        type="button"
                        onClick={onResetarPreferencias}
                        className="inline-flex min-h-10 items-center gap-1.5 text-sm font-bold text-muted underline underline-offset-4 transition-colors hover:text-ink"
                    >
                        <RotateCcw size={14} />
                        <span>Restaurar padrões</span>
                    </button>

                    <button
                        type="button"
                        onClick={onIniciarDeck}
                        className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-forest px-7 text-sm font-bold text-white transition-colors hover:bg-forest-hover sm:w-auto"
                    >
                        <Heart size={18} />
                        <span>Começar a explorar</span>
                    </button>
                </div>
            </div>
        </div>
    );
};

const GaleriaCardMatch = ({ imovel, indiceFoto, onMudarFoto }) => {
    const fotos = imovel?.fotos?.length ? imovel.fotos.map(normalizarUrlFoto) : [IMAGEM_PLACEHOLDER];
    const totalFotos = fotos.length;
    const fotoAtual = fotos[indiceFoto] || IMAGEM_PLACEHOLDER;
    const percentualQueda = calcularPercentualQueda(imovel);

    const irFotoAnterior = (e) => {
        e.stopPropagation();
        onMudarFoto((indiceFoto - 1 + totalFotos) % totalFotos);
    };

    const irProximaFoto = (e) => {
        e.stopPropagation();
        onMudarFoto((indiceFoto + 1) % totalFotos);
    };

    return (
        <div className="relative h-72 select-none overflow-hidden bg-sage sm:h-96">
            <img
                src={fotoAtual}
                alt={imovel.titulo || 'Imóvel'}
                onError={(e) => {
                    e.target.onerror = null;
                    e.target.src = IMAGEM_PLACEHOLDER;
                }}
                className="h-full w-full object-cover transition-all duration-300"
            />

            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/20 to-ink/30" />

            {/* Indicadores de foto no topo */}
            {totalFotos > 1 && (
                <div className="absolute inset-x-4 top-3 z-10 flex gap-1.5">
                    {fotos.slice(0, 10).map((urlFoto, idx) => (
                        <div
                            key={`${imovel.id_unico}-bar-${urlFoto}`}
                            className={`h-1 flex-1 rounded-full transition-all ${
                                idx === indiceFoto ? 'bg-lime' : 'bg-white/40'
                            }`}
                        />
                    ))}
                </div>
            )}

            {/* Badges superiores */}
            <div className="absolute left-4 right-4 top-6 z-10 flex items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                    {imovel.destaque && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-lime px-2.5 py-1 text-[11px] font-bold text-forest">
                            <Sparkles size={12} />
                            <span>Destaque</span>
                        </span>
                    )}
                    <span className="rounded-md bg-white px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-ink">
                        {imovel.modalidade || 'VENDA'}
                    </span>
                    <span className="rounded-md bg-ink/70 px-2.5 py-1 text-[11px] font-bold text-paper backdrop-blur-sm">
                        {imovel.subtipo && imovel.subtipo !== 'Padrão' ? imovel.subtipo : imovel.tipo || 'Imóvel'}
                    </span>
                    {percentualQueda > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-[#774708] px-2.5 py-1 text-[11px] font-bold text-[#f7eedb]">
                            <TrendingDown size={12} />
                            <span>-{percentualQueda}%</span>
                        </span>
                    )}
                </div>

                <span className="rounded-md bg-ink/70 px-2.5 py-1 text-[11px] font-semibold text-paper backdrop-blur-sm">
                    {indiceFoto + 1} / {totalFotos}
                </span>
            </div>

            {/* Setas de navegação de fotos */}
            {totalFotos > 1 && (
                <>
                    <button
                        type="button"
                        onClick={irFotoAnterior}
                        aria-label="Foto anterior"
                        className="absolute left-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-ink/60 text-white backdrop-blur-sm transition-colors hover:bg-ink/85"
                    >
                        <ChevronLeft size={20} />
                    </button>
                    <button
                        type="button"
                        onClick={irProximaFoto}
                        aria-label="Próxima foto"
                        className="absolute right-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-ink/60 text-white backdrop-blur-sm transition-colors hover:bg-ink/85"
                    >
                        <ChevronRight size={20} />
                    </button>
                </>
            )}

            {/* Preço e localização sobrepostos na base da foto */}
            <div className="absolute bottom-4 left-5 right-5 z-10 text-white">
                <div className="flex items-baseline justify-between gap-2">
                    <p className="font-display text-2xl tracking-tight drop-shadow-sm sm:text-3xl">
                        {formatarMoeda(imovel.preco)}
                    </p>
                    <span className="inline-flex items-center gap-1 rounded-md bg-white/15 px-2.5 py-1 text-xs font-semibold text-paper backdrop-blur-sm">
                        <Building2 size={13} />
                        <span>{imovel.imobiliaria || 'Imobiliária'}</span>
                    </span>
                </div>
                <p className="mt-1 line-clamp-1 text-sm font-bold text-paper sm:text-base">
                    {imovel.titulo || `${imovel.tipo || 'Imóvel'} em ${imovel.bairro || imovel.cidade}`}
                </p>
                <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-[#e0e9dd]">
                    <MapPin size={13} className="shrink-0 text-lime" />
                    <span>
                        {imovel.bairro || 'Bairro não informado'} · {imovel.cidade || 'São João del Rei'}
                    </span>
                </p>
            </div>
        </div>
    );
};

const CardImovelMatch = ({
    imovel,
    animacaoSaida,
    onPassar,
    onDarMatch,
}) => {
    const [indiceFoto, setIndiceFoto] = useState(0);
    const areaExibicao = obterAreaExibicao(imovel);

    useEffect(() => {
        setIndiceFoto(0);
    }, [imovel?.id_unico]);

    let classeAnimacao = 'translate-x-0 rotate-0 opacity-100';
    if (animacaoSaida === 'esquerda') {
        classeAnimacao = '-translate-x-24 -rotate-6 opacity-0';
    } else if (animacaoSaida === 'direita') {
        classeAnimacao = 'translate-x-24 rotate-6 opacity-0';
    }

    return (
        <div
            className={`mx-auto max-w-lg overflow-hidden rounded-xl border border-line bg-white shadow-sm transition-all duration-200 ${classeAnimacao}`}
        >
            <GaleriaCardMatch
                imovel={imovel}
                indiceFoto={indiceFoto}
                onMudarFoto={setIndiceFoto}
            />

            <div className="p-5 sm:p-6">
                {/* Atributos principais */}
                <div className="grid grid-cols-4 gap-2 border-b border-line pb-4 text-center">
                    <div className="rounded-lg border border-line bg-paper px-2 py-2.5">
                        <div className="flex items-center justify-center gap-1 text-sm font-bold text-ink">
                            <Bed size={16} className="text-forest" />
                            <span>{imovel.quartos || 0}</span>
                        </div>
                        <span className="mt-0.5 block text-[11px] font-medium text-muted">
                            Quartos
                        </span>
                    </div>

                    <div className="rounded-lg border border-line bg-paper px-2 py-2.5">
                        <div className="flex items-center justify-center gap-1 text-sm font-bold text-ink">
                            <Bath size={16} className="text-forest" />
                            <span>{imovel.banheiros || 0}</span>
                        </div>
                        <span className="mt-0.5 block text-[11px] font-medium text-muted">
                            Banheiros
                        </span>
                    </div>

                    <div className="rounded-lg border border-line bg-paper px-2 py-2.5">
                        <div className="flex items-center justify-center gap-1 text-sm font-bold text-ink">
                            <Car size={16} className="text-forest" />
                            <span>{imovel.vagas || 0}</span>
                        </div>
                        <span className="mt-0.5 block text-[11px] font-medium text-muted">
                            Vagas
                        </span>
                    </div>

                    <div className="rounded-lg border border-line bg-paper px-2 py-2.5">
                        <div className="flex items-center justify-center gap-1 text-sm font-bold text-ink">
                            <Maximize size={15} className="text-forest" />
                            <span>{areaExibicao > 0 ? `${areaExibicao}m²` : '--'}</span>
                        </div>
                        <span className="mt-0.5 block text-[11px] font-medium text-muted">
                            Área
                        </span>
                    </div>
                </div>

                {/* Descrição resumida */}
                {imovel.descricao && (
                    <p className="mt-4 line-clamp-2 text-xs text-muted sm:text-sm">
                        {imovel.descricao}
                    </p>
                )}

                {/* Botões de ação */}
                <div className="mt-5 grid grid-cols-[1fr_auto_1fr] items-center gap-2 border-t border-line pt-4">
                    <button
                        type="button"
                        onClick={onPassar}
                        title="Passar para o próximo (Seta Esquerda)"
                        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-line bg-white px-3 text-sm font-bold text-ink transition-colors hover:bg-sage active:scale-95"
                    >
                        <X size={18} />
                        <span>Passar</span>
                    </button>

                    <Link
                        to={`/imovel/${imovel.id_unico}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Ver ficha completa do imóvel (abre em nova guia)"
                        className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-line bg-white px-3 text-sm font-bold text-ink transition-colors hover:bg-sage"
                    >
                        <Eye size={17} />
                        <span className="hidden sm:inline">Detalhes</span>
                    </Link>

                    <button
                        type="button"
                        onClick={onDarMatch}
                        title="Dar Match e salvar imóvel (Seta Direita)"
                        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-forest px-3 text-sm font-bold text-white transition-colors hover:bg-forest-hover active:scale-95"
                    >
                        <Heart size={18} fill="currentColor" className="text-lime" />
                        <span>Match</span>
                    </button>
                </div>

                <p className="mt-3 text-center text-xs text-muted">
                    Use as setas <kbd className="rounded bg-sage px-1.5 py-0.5 font-bold text-forest">←</kbd> e <kbd className="rounded bg-sage px-1.5 py-0.5 font-bold text-forest">→</kbd> no teclado.
                </p>
            </div>
        </div>
    );
};

const GavetaMeusMatches = ({
    aberta,
    imoveisMatch,
    carregandoMatches,
    onFechar,
    onRemoverMatch,
    onLimparTodos,
}) => {
    if (!aberta) return null;

    const abrirSiteImobiliaria = (imovel) => {
        if (!imovel?.link) return;
        registrarCliqueLead(imovel.id_unico, 'match');
        globalThis.open(imovel.link, '_blank', 'noopener,noreferrer');
    };

    return (
        <div className="fixed inset-0 z-50 flex justify-end bg-ink/55 backdrop-blur-sm">
            <div className="flex h-full w-full max-w-md flex-col bg-paper shadow-2xl">
                <div className="flex items-center justify-between border-b border-line bg-white p-5">
                    <div className="flex items-center gap-2.5">
                        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-forest text-lime">
                            <Heart size={18} fill="currentColor" />
                        </div>
                        <div>
                            <h3 className="font-display text-2xl leading-none text-ink">
                                Meus matches ({imoveisMatch.length})
                            </h3>
                            <p className="mt-0.5 text-xs text-muted">
                                Salvos nos cookies deste navegador
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={onFechar}
                        aria-label="Fechar lista de matches"
                        className="rounded-lg p-2 text-muted transition-colors hover:bg-sage hover:text-ink"
                    >
                        <X size={20} />
                    </button>
                </div>

                {imoveisMatch.length > 0 && (
                    <div className="flex items-center justify-between border-b border-line bg-sage/60 px-5 py-2.5">
                        <span className="text-xs font-medium text-muted">
                            Seus favoritos ficam salvos ao voltar ao site
                        </span>
                        <button
                            type="button"
                            onClick={onLimparTodos}
                            className="ml-2 shrink-0 text-xs font-bold text-forest underline underline-offset-4 hover:text-ink"
                        >
                            Limpar todos
                        </button>
                    </div>
                )}

                <div className="flex-1 space-y-3 overflow-y-auto p-4">
                    {carregandoMatches && imoveisMatch.length === 0 && (
                        <div className="py-12 text-center text-sm text-muted">
                            Carregando seus imóveis salvos...
                        </div>
                    )}

                    {!carregandoMatches && imoveisMatch.length === 0 && (
                        <div className="px-4 py-16 text-center">
                            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-xl bg-sage text-forest">
                                <Heart size={28} />
                            </div>
                            <h4 className="font-display text-2xl text-ink">
                                Nenhum match salvo
                            </h4>
                            <p className="mx-auto mt-1 max-w-xs text-xs text-muted">
                                Quando você clicar em &ldquo;Match&rdquo; em um imóvel, ele ficará salvo aqui para visitar o site da imobiliária quando quiser.
                            </p>
                        </div>
                    )}

                    {imoveisMatch.map((imovel) => {
                        const fotoCapa = imovel.fotos?.[0] ? normalizarUrlFoto(imovel.fotos[0]) : IMAGEM_PLACEHOLDER;
                        return (
                            <div
                                key={imovel.id_unico}
                                className="flex gap-3 rounded-xl border border-line bg-white p-3 transition-colors hover:border-moss/60"
                            >
                                <img
                                    src={fotoCapa}
                                    alt={imovel.titulo || 'Imóvel'}
                                    onError={(e) => {
                                        e.target.onerror = null;
                                        e.target.src = IMAGEM_PLACEHOLDER;
                                    }}
                                    className="h-24 w-24 shrink-0 rounded-lg bg-sage object-cover"
                                />

                                <div className="flex min-w-0 flex-1 flex-col justify-between">
                                    <div>
                                        <div className="flex items-start justify-between gap-2">
                                            <p className="truncate text-sm font-bold text-ink">
                                                {formatarMoeda(imovel.preco)}
                                            </p>
                                            <button
                                                type="button"
                                                onClick={() => onRemoverMatch(imovel.id_unico)}
                                                title="Excluir este Match"
                                                className="shrink-0 rounded-md p-1 text-muted transition-colors hover:bg-sage hover:text-ink"
                                            >
                                                <Trash2 size={15} />
                                            </button>
                                        </div>
                                        <p className="truncate text-xs font-semibold text-ink">
                                            {imovel.titulo || `${imovel.tipo || 'Imóvel'} em ${imovel.bairro || imovel.cidade}`}
                                        </p>
                                        <p className="truncate text-[11px] text-muted">
                                            {imovel.bairro || 'Bairro não inf.'} · {imovel.imobiliaria}
                                        </p>
                                    </div>

                                    <div className="mt-2 flex items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => abrirSiteImobiliaria(imovel)}
                                            className="inline-flex flex-1 items-center justify-center gap-1 rounded-md bg-forest px-2.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-forest-hover"
                                        >
                                            <span>Imobiliária</span>
                                            <ExternalLink size={12} />
                                        </button>
                                        <Link
                                            to={`/imovel/${imovel.id_unico}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            onClick={onFechar}
                                            className="rounded-md border border-line bg-white px-2.5 py-1.5 text-xs font-bold text-ink transition-colors hover:bg-sage"
                                        >
                                            Detalhes
                                        </Link>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
};

const CHAVE_STORAGE_MATCH = 'crawty_match_sessao';

const lerSessaoMatch = () => {
    try {
        const bruta = sessionStorage.getItem(CHAVE_STORAGE_MATCH);
        if (bruta) {
            const parsed = JSON.parse(bruta);
            if (parsed && typeof parsed === 'object') {
                return parsed;
            }
        }
    } catch {
        // sessionStorage indisponível ou erro no parse
    }
    return null;
};

const salvarSessaoMatch = (dados) => {
    try {
        sessionStorage.setItem(CHAVE_STORAGE_MATCH, JSON.stringify(dados));
    } catch {
        // silêncio
    }
};

const ModoMatch = () => {
    const sessaoInicial = useMemo(() => lerSessaoMatch(), []);

    // Restaura etapa e preferências salvas, ou inicia em preferências
    const [etapa, setEtapa] = useState(() => sessaoInicial?.etapa || 'preferencias');
    const [preferencias, setPreferencias] = useState(() => ({
        ...PREFERENCIAS_INICIAIS,
        ...(sessaoInicial?.preferencias || {}),
    }));
    const [opcoesBanco, setOpcoesBanco] = useState({
        estados: [],
        cidades_por_estado: {},
        imobiliarias_por_estado: {},
        cidades: [],
        bairros: [],
        bairros_por_cidade: {},
        tipos: [],
    });

    // Estado do Deck de Cards restaurado da sessão
    const [filaImoveis, setFilaImoveis] = useState(() => sessaoInicial?.filaImoveis || []);
    const [indiceAtual, setIndiceAtual] = useState(() => sessaoInicial?.indiceAtual || 0);
    const [paginaDeck, setPaginaDeck] = useState(() => sessaoInicial?.paginaDeck || 1);
    const [totalPaginasDeck, setTotalPaginasDeck] = useState(() => sessaoInicial?.totalPaginasDeck || 1);
    const [totalEncontrados, setTotalEncontrados] = useState(() => sessaoInicial?.totalEncontrados || 0);
    const [carregandoDeck, setCarregandoDeck] = useState(false);
    const [animacaoSaida, setAnimacaoSaida] = useState('');
    const [avisoMatchRecente, setAvisoMatchRecente] = useState('');

    // Estado dos Matches salvos no Cookie
    const [idsMatches, setIdsMatches] = useState(() => lerIdsMatchesCookie());
    const [imoveisMatch, setImoveisMatch] = useState([]);
    const [carregandoMatches, setCarregandoMatches] = useState(false);
    const [gavetaAberta, setGavetaAberta] = useState(false);

    // Salva o progresso da fila e preferências na sessão para não resetar se o usuário sair/recarregar
    useEffect(() => {
        salvarSessaoMatch({
            etapa,
            preferencias,
            filaImoveis,
            indiceAtual,
            paginaDeck,
            totalPaginasDeck,
            totalEncontrados,
        });
    }, [etapa, preferencias, filaImoveis, indiceAtual, paginaDeck, totalPaginasDeck, totalEncontrados]);

    // Carrega opções de cidades, bairros e tipos do backend
    useEffect(() => {
        getFiltros('ativos')
            .then((res) => {
                if (res?.cidades) {
                    setOpcoesBanco(res);
                }
            })
            .catch(() => {});
    }, []);

    // Hidrata os detalhes dos imóveis salvos no cookie
    useEffect(() => {
        let ativo = true;

        const carregarDetalhesMatches = async () => {
            if (idsMatches.length === 0) {
                setImoveisMatch([]);
                return;
            }

            setCarregandoMatches(true);
            const promessas = idsMatches.map(async (idUnico) => {
                const emCache = obterImovelCacheMemoria(idUnico);
                if (emCache) return emCache;
                try {
                    const dados = await getImovelDetalhes(idUnico);
                    if (dados?.id_unico) {
                        salvarImovelCacheMemoria(dados);
                        return dados;
                    }
                    return null;
                } catch {
                    return null;
                }
            });

            const resultados = await Promise.all(promessas);
            if (ativo) {
                setImoveisMatch(resultados.filter(Boolean));
                setCarregandoMatches(false);
            }
        };

        void carregarDetalhesMatches();
        return () => {
            ativo = false;
        };
    }, [idsMatches]);

    const buscarLoteImoveisDeck = useCallback(
        async (paginaSolicitada, anexar = false) => {
            setCarregandoDeck(true);
            try {
                const params = montarParametrosBuscaMatch(preferencias, paginaSolicitada);
                const resposta = await getImoveis(params);
                const novosItens = (resposta?.data || []).filter((item) => item?.id_unico);
                novosItens.forEach(salvarImovelCacheMemoria);

                const totalRegistros = Number(resposta?.meta?.total ?? novosItens.length);
                const limite = Number(params.limit || 24);
                const totalPags =
                    Number(resposta?.meta?.total_pages) ||
                    Number(resposta?.meta?.pages) ||
                    Math.ceil(totalRegistros / limite) ||
                    1;

                setTotalPaginasDeck(totalPags);
                setTotalEncontrados(totalRegistros);
                setPaginaDeck(paginaSolicitada);

                if (anexar) {
                    setFilaImoveis((prev) => {
                        const idsExistentes = new Set(prev.map((i) => i.id_unico));
                        const itensNaoDuplicados = novosItens.filter((i) => !idsExistentes.has(i.id_unico));
                        return [...prev, ...itensNaoDuplicados];
                    });
                } else {
                    setFilaImoveis(novosItens);
                    setIndiceAtual(0);
                }
            } catch (error) {
                console.error('Erro ao buscar imóveis para o Modo Match:', error);
                if (!anexar) setFilaImoveis([]);
            } finally {
                setCarregandoDeck(false);
            }
        },
        [preferencias]
    );

    const handleAtualizarCampoPreferencia = (campo, valor) => {
        setPreferencias((prev) => ({ ...prev, [campo]: valor }));
    };

    const handleIniciarDeck = () => {
        setEtapa('deck');
        void buscarLoteImoveisDeck(1, false);
    };

    useEffect(() => {
        if (etapa === 'deck' && filaImoveis.length === 0 && !carregandoDeck) {
            void buscarLoteImoveisDeck(1, false);
        }
    }, [etapa, filaImoveis.length, carregandoDeck, buscarLoteImoveisDeck]);

    // Prefetch automático: quando restarem 6 ou menos cards na fila carregada, busca a próxima página
    useEffect(() => {
        if (etapa !== 'deck') return;
        const faltamCards = filaImoveis.length - indiceAtual;
        const temMaisNoServidor = filaImoveis.length < totalEncontrados;

        if (temMaisNoServidor && faltamCards <= 6 && !carregandoDeck) {
            const proximaPagina = Math.floor(filaImoveis.length / 24) + 1;
            if (proximaPagina <= totalPaginasDeck) {
                void buscarLoteImoveisDeck(proximaPagina, true);
            }
        }
    }, [etapa, indiceAtual, filaImoveis.length, totalEncontrados, totalPaginasDeck, carregandoDeck, buscarLoteImoveisDeck]);

    const imovelAtual = filaImoveis[indiceAtual] || null;

    const avancarParaProximoCard = useCallback(() => {
        setIndiceAtual((prev) => prev + 1);
        setAnimacaoSaida('');
    }, []);

    const handlePassarCard = useCallback(() => {
        if (!imovelAtual || animacaoSaida) return;
        setAnimacaoSaida('esquerda');
        setTimeout(() => {
            avancarParaProximoCard();
        }, 180);
    }, [imovelAtual, animacaoSaida, avancarParaProximoCard]);

    const handleDarMatchCard = useCallback(() => {
        if (!imovelAtual || animacaoSaida) return;
        const novosIds = adicionarMatchCookie(imovelAtual);
        setIdsMatches(novosIds);
        setAvisoMatchRecente(imovelAtual.titulo || 'Imóvel salvo nos seus Matches!');
        setAnimacaoSaida('direita');

        setTimeout(() => {
            avancarParaProximoCard();
        }, 180);

        setTimeout(() => {
            setAvisoMatchRecente('');
        }, 2400);
    }, [imovelAtual, animacaoSaida, avancarParaProximoCard]);

    // Atalhos de teclado (Setas Esquerda e Direita) quando estiver no Deck
    useEffect(() => {
        if (etapa !== 'deck' || gavetaAberta || !imovelAtual) return undefined;

        const aoPressionarTecla = (e) => {
            if (e.key === 'ArrowLeft') {
                e.preventDefault();
                handlePassarCard();
            } else if (e.key === 'ArrowRight') {
                e.preventDefault();
                handleDarMatchCard();
            }
        };

        globalThis.addEventListener('keydown', aoPressionarTecla);
        return () => globalThis.removeEventListener('keydown', aoPressionarTecla);
    }, [etapa, gavetaAberta, imovelAtual, handlePassarCard, handleDarMatchCard]);

    const handleRemoverMatch = (idUnico) => {
        const atualizados = removerMatchCookie(idUnico);
        setIdsMatches(atualizados);
    };

    const handleLimparTodosMatches = () => {
        const vazio = limparTodosMatchesCookie();
        setIdsMatches(vazio);
    };

    return (
        <main className="mx-auto w-full max-w-5xl px-4 py-9 sm:px-8 sm:py-12">
            <BarraSuperiorMatch
                etapa={etapa}
                totalMatches={idsMatches.length}
                onVoltarPreferencias={() => setEtapa('preferencias')}
                onAbrirGavetaMatches={() => setGavetaAberta(true)}
            />

            {avisoMatchRecente && (
                <div className="fixed bottom-6 left-1/2 z-40 inline-flex -translate-x-1/2 items-center gap-2 rounded-lg bg-forest px-4 py-2.5 text-xs font-bold text-white shadow-xl sm:text-sm">
                    <CheckCircle2 size={16} className="shrink-0 text-lime" />
                    <span>Match salvo nos seus favoritos!</span>
                </div>
            )}

            {etapa === 'preferencias' && (
                <TelaPreferenciasMatch
                    preferencias={preferencias}
                    opcoesBanco={opcoesBanco}
                    onAtualizarCampo={handleAtualizarCampoPreferencia}
                    onIniciarDeck={handleIniciarDeck}
                    onResetarPreferencias={() => setPreferencias(PREFERENCIAS_INICIAIS)}
                />
            )}

            {etapa === 'deck' && (
                <div>
                    {/* Barra de progresso / resumo de filtros ativos */}
                    <div className="mx-auto mb-3 flex max-w-lg items-center justify-between px-1 text-sm text-muted">
                        <span>
                            {totalEncontrados > 0
                                ? `Imóvel ${Math.min(indiceAtual + 1, totalEncontrados)} de ${totalEncontrados}`
                                : 'Buscando imóveis compatíveis...'}
                        </span>
                        <button
                            type="button"
                            onClick={() => setEtapa('preferencias')}
                            className="font-bold text-forest hover:underline"
                        >
                            Alterar preferências
                        </button>
                    </div>

                    {carregandoDeck && filaImoveis.length === 0 && (
                        <div className="mx-auto max-w-lg rounded-xl border border-line bg-white p-12 text-center">
                            <div className="mx-auto mb-3 flex h-12 w-12 animate-pulse items-center justify-center rounded-lg bg-sage text-forest">
                                <Heart size={24} />
                            </div>
                            <p className="font-display text-2xl text-ink">
                                Preparando sua fila...
                            </p>
                            <p className="mt-1 text-sm text-muted">
                                Selecionando os melhores anúncios com fotos de acordo com suas preferências.
                            </p>
                        </div>
                    )}

                    {imovelAtual && (
                        <CardImovelMatch
                            imovel={imovelAtual}
                            animacaoSaida={animacaoSaida}
                            onPassar={handlePassarCard}
                            onDarMatch={handleDarMatchCard}
                        />
                    )}

                    {!imovelAtual && (carregandoDeck || (totalEncontrados > 0 && indiceAtual < totalEncontrados)) && (
                        <div className="mx-auto max-w-lg rounded-xl border border-line bg-white p-12 text-center">
                            <div className="mx-auto mb-3 flex h-12 w-12 animate-spin items-center justify-center rounded-lg border-2 border-sage border-t-forest" />
                            <p className="font-display text-2xl text-ink">
                                Carregando mais imóveis...
                            </p>
                            <p className="mt-1 text-sm text-muted">
                                Buscando os próximos anúncios compatíveis com o seu perfil.
                            </p>
                        </div>
                    )}

                    {!carregandoDeck && !imovelAtual && (!totalEncontrados || indiceAtual >= totalEncontrados) && (
                        <div className="mx-auto max-w-lg rounded-xl border border-line bg-white p-10 text-center">
                            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-sage text-forest">
                                <Sparkles size={24} />
                            </div>
                            <h3 className="font-display text-2xl text-ink">
                                {filaImoveis.length === 0
                                    ? 'Nenhum imóvel no seu perfil'
                                    : 'Você viu todos os imóveis'}
                            </h3>
                            <p className="mx-auto mt-1.5 max-w-sm text-sm text-muted">
                                {filaImoveis.length === 0
                                    ? 'Tente flexibilizar o orçamento máximo ou selecionar todos os bairros para descobrir mais opções.'
                                    : 'Altere suas preferências para explorar outros imóveis ou confira seus matches salvos.'}
                            </p>
                            <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                                <button
                                    type="button"
                                    onClick={() => setEtapa('preferencias')}
                                    className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-forest px-5 text-sm font-bold text-white transition-colors hover:bg-forest-hover"
                                >
                                    <SlidersHorizontal size={16} />
                                    <span>Rever preferências</span>
                                </button>
                                {filaImoveis.length > 0 && (
                                    <button
                                        type="button"
                                        onClick={() => setIndiceAtual(0)}
                                        className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-line bg-white px-5 text-sm font-bold text-ink transition-colors hover:bg-sage"
                                    >
                                        <RotateCcw size={16} />
                                        <span>Recomeçar fila</span>
                                    </button>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            )}

            <GavetaMeusMatches
                aberta={gavetaAberta}
                imoveisMatch={imoveisMatch}
                carregandoMatches={carregandoMatches}
                onFechar={() => setGavetaAberta(false)}
                onRemoverMatch={handleRemoverMatch}
                onLimparTodos={handleLimparTodosMatches}
            />
        </main>
    );
};

export default ModoMatch;

