import { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
    Building2,
    BarChart3,
    LogOut,
    Phone,
    Mail,
    Globe,
    Award,
    Sparkles,
    MousePointerClick,
    Home,
    Lock,
    CheckCircle2,
    AlertCircle,
    Save,
    ArrowUpRight,
    Plus,
    Pencil,
    Trash2,
    Power,
    Eye,
    Search,
    TrendingDown,
    UserCog,
    RotateCcw,
    Archive,
    Activity,
} from 'lucide-react';
import {
    obterMeuPerfilCorretorApi,
    atualizarPerfilCorretorApi,
    listarMeusImoveisCorretorApi,
    cadastrarImovelCorretorApi,
    editarImovelCorretorApi,
    alterarStatusImovelCorretorApi,
    excluirImovelCorretorApi,
    reativarImovelCorretorApi,
    obterMetricasCorretorApi,
    impulsionarImovelCorretorApi,
    cancelarImpulsionamentoCorretorApi,
} from '../services/api';
import {
    estaAutenticadoCorretor,
    obterPerfilCorretorLocal,
    atualizarPerfilCorretorLocal,
    encerrarSessaoCorretor,
} from '../utils/authCorretor';
import ModalImovelCorretor from '../components/ModalImovelCorretor';
import ModalImpulsionarImovel from '../components/ModalImpulsionarImovel';

const IMAGEM_PADRAO =
    'https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=600&q=80';

const formatarMoeda = (valor) => {
    if (!valor || Number(valor) <= 0) return 'Sob Consulta';
    return new Intl.NumberFormat('pt-BR', {
        style: 'currency',
        currency: 'BRL',
        maximumFractionDigits: 0,
    }).format(valor);
};

const filtrarImoveisCarteira = (lista, termoBusca, filtroStatus) => {
    const termo = termoBusca.trim().toLowerCase();
    return lista.filter((imovel) => {
        const ehExcluido = Boolean(imovel.excluido);
        const ehAtivo = imovel.ativo !== false;

        if (filtroStatus === 'arquivados') {
            if (!ehExcluido) return false;
        } else {
            if (ehExcluido) return false;
            if (filtroStatus === 'ativos' && !ehAtivo) return false;
            if (filtroStatus === 'inativos' && ehAtivo) return false;
        }

        if (!termo) return true;
        const titulo = (imovel.titulo || '').toLowerCase();
        const codigo = (imovel.codigo_original || '').toLowerCase();
        const bairro = (imovel.bairro || '').toLowerCase();
        return titulo.includes(termo) || codigo.includes(termo) || bairro.includes(termo);
    });
};

const CabecalhoPainelCorretor = ({ corretor, onNovoImovel, onLogout }) => (
    <div className="mb-6 flex flex-col gap-5 rounded-xl bg-forest p-6 text-white sm:p-8 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
            <div className="mb-2 flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold uppercase tracking-[.12em] text-lime">
                    Área do corretor · Parceiro verificado
                </span>
                {corretor?.creci && (
                    <span className="rounded-md bg-white/10 px-2.5 py-0.5 text-xs font-semibold text-[#e0e9dd]">
                        CRECI {corretor.creci}
                    </span>
                )}
            </div>
            <h1 className="break-words font-display text-3xl leading-tight tracking-[-.04em] sm:text-4xl">
                {corretor?.imobiliaria || corretor?.nome || 'Área do Corretor'}
            </h1>
            <p className="mt-1.5 text-sm text-[#e0e9dd]">
                Responsável: <strong className="text-white">{corretor?.nome}</strong> ({corretor?.usuario})
            </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
            <button
                type="button"
                onClick={onNovoImovel}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-lime px-4 text-sm font-bold text-forest transition-colors hover:bg-[#cdd988]"
            >
                <Plus size={17} />
                <span>Cadastrar imóvel</span>
            </button>

            <Link
                to="/estatisticas"
                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-4 text-sm font-bold text-white transition-colors hover:bg-white/20"
            >
                <BarChart3 size={16} />
                <span>Mercado</span>
                <ArrowUpRight size={14} />
            </Link>

            <Link
                to="/monitoramento"
                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-3.5 text-sm font-bold text-white transition-colors hover:bg-white/20"
            >
                <Activity size={16} />
                <span>Monitoramento</span>
            </Link>

            <button
                type="button"
                onClick={onLogout}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-3.5 text-sm font-bold text-white transition-colors hover:bg-white/20"
            >
                <LogOut size={16} />
                <span>Sair</span>
            </button>
        </div>
    </div>
);

const ResumoMetricasCorretor = ({ resumoConta, metricas }) => (
    <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-xl border border-line bg-white p-5">
            <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-muted">Imóveis na carteira</span>
                <Home size={18} className="text-moss" />
            </div>
            <p className="mt-2 font-display text-[clamp(1.7rem,3vw,2.4rem)] leading-tight tracking-tight text-ink">
                {metricas?.total_imoveis ?? (resumoConta.imoveis_ativos + resumoConta.imoveis_inativos)}
            </p>
            <p className="mt-1 text-sm text-muted">
                {metricas?.ativos ?? resumoConta.imoveis_ativos} ativos · {metricas?.pausados ?? resumoConta.imoveis_inativos} pausados
                {(metricas?.arquivados || 0) > 0 && ` · ${metricas.arquivados} no histórico`}
            </p>
        </div>

        <div className="rounded-xl border border-line bg-white p-5">
            <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-muted">Cliques &amp; leads totais</span>
                <MousePointerClick size={18} className="text-moss" />
            </div>
            <p className="mt-2 font-display text-[clamp(1.7rem,3vw,2.4rem)] leading-tight tracking-tight text-forest">
                {metricas?.total_cliques ?? resumoConta.cliques_totais}
            </p>
            <p className="mt-1 text-sm text-muted">Histórico acumulado preservado</p>
        </div>

        <div className="rounded-xl border border-[#d6dec8] bg-sage p-5">
            <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-forest">Imóveis em destaque</span>
                <Sparkles size={18} className="text-forest" />
            </div>
            <p className="mt-2 font-display text-[clamp(1.7rem,3vw,2.4rem)] leading-tight tracking-tight text-ink">
                {metricas?.impulsionados ?? 0}
            </p>
            <p className="mt-1 text-sm text-muted">Prioridade no topo por relevância</p>
        </div>
    </div>
);

const obterClasseCardImovel = (ehExcluido, ehDestaque) => {
    if (ehExcluido) return 'border border-dashed border-line bg-paper opacity-90';
    if (ehDestaque) return 'border border-forest bg-white ring-1 ring-lime';
    return 'border border-line bg-white hover:border-moss/60';
};

const BadgesImovelCarteira = ({ ehExcluido, ehDestaque, ativo, modalidade, tipo, codigo }) => (
    <div className="mb-1 flex flex-wrap items-center gap-1.5">
        {ehExcluido ? (
            <span className="inline-flex items-center gap-1 rounded-md border border-line bg-paper px-2 py-0.5 text-[10px] font-bold uppercase text-muted">
                <Archive size={11} />
                <span>Arquivado</span>
            </span>
        ) : (
            <>
                {ehDestaque && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-lime px-2 py-0.5 text-[10px] font-bold uppercase text-forest">
                        <Sparkles size={11} />
                        <span>Destaque</span>
                    </span>
                )}
                <span
                    className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                        ativo
                            ? 'bg-sage text-forest'
                            : 'border border-[#e6d4a8] bg-[#f7eedb] text-[#774708]'
                    }`}
                >
                    {ativo ? 'Ativo na vitrine' : 'Pausado'}
                </span>
            </>
        )}
        <span className="rounded-md border border-line bg-paper px-2 py-0.5 text-[10px] font-bold uppercase text-ink">
            {modalidade}
        </span>
        <span className="rounded-md bg-paper px-2 py-0.5 text-[10px] font-semibold text-muted">
            {tipo}
        </span>
        <span className="text-[11px] font-medium text-muted">
            Cód. {codigo}
        </span>
    </div>
);

const AcoesImovelCarteira = ({
    ehExcluido,
    ehDestaque,
    ativo,
    imovel,
    onImpulsionar,
    onEditar,
    onAlternarStatus,
    onExcluir,
    onReativar,
}) => {
    if (ehExcluido) {
        return (
            <div className="flex w-full flex-wrap items-center justify-end gap-2 border-t border-line pt-3 sm:w-auto sm:flex-nowrap sm:border-t-0 sm:pt-0">
                <button
                    type="button"
                    onClick={() => onReativar(imovel)}
                    title="Reativar este imóvel na vitrine ativa"
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-forest px-3.5 text-xs font-bold text-white transition-colors hover:bg-forest-hover"
                >
                    <RotateCcw size={14} />
                    <span>Reativar</span>
                </button>

                <button
                    type="button"
                    onClick={() => onEditar(imovel)}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-xs font-bold text-ink transition-colors hover:bg-sage"
                >
                    <Pencil size={14} />
                    <span>Editar</span>
                </button>
            </div>
        );
    }

    return (
        <div className="flex w-full flex-wrap items-center justify-end gap-2 border-t border-line pt-3 sm:w-auto sm:flex-nowrap sm:border-t-0 sm:pt-0">
            <button
                type="button"
                onClick={() => onImpulsionar(imovel)}
                title={ehDestaque ? 'Gerenciar destaque ativo' : 'Impulsionar imóvel para o topo'}
                className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition-colors ${
                    ehDestaque
                        ? 'border border-forest bg-sage text-forest hover:bg-lime'
                        : 'bg-forest text-white hover:bg-forest-hover'
                }`}
            >
                <Sparkles size={14} />
                <span>{ehDestaque ? 'Destaque ativo' : 'Dar destaque'}</span>
            </button>

            <button
                type="button"
                onClick={() => onEditar(imovel)}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-xs font-bold text-ink transition-colors hover:bg-sage"
            >
                <Pencil size={14} />
                <span>Editar</span>
            </button>

            <button
                type="button"
                onClick={() => onAlternarStatus(imovel)}
                title={ativo ? 'Pausar exibição do imóvel' : 'Reativar imóvel na vitrine'}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-xs font-bold text-ink transition-colors hover:bg-sage"
            >
                <Power size={14} />
                <span>{ativo ? 'Pausar' : 'Ativar'}</span>
            </button>

            <Link
                to={`/imovel/${imovel.id_unico}`}
                target="_blank"
                rel="noopener noreferrer"
                title="Visualizar página pública do imóvel"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-white text-ink transition-colors hover:bg-sage"
            >
                <Eye size={15} />
            </Link>

            <button
                type="button"
                onClick={() => onExcluir(imovel)}
                title="Mover imóvel para o histórico de arquivados"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#e6d4a8] bg-[#f7eedb] text-[#774708] transition-colors hover:bg-[#efe0c0]"
            >
                <Trash2 size={15} />
            </button>
        </div>
    );
};

const ItemImovelCarteira = ({
    imovel,
    onEditar,
    onAlternarStatus,
    onImpulsionar,
    onExcluir,
    onReativar,
}) => {
    const ehExcluido = Boolean(imovel.excluido);
    const ativo = imovel.ativo !== false && !ehExcluido;
    const ehDestaque = Boolean(imovel.destaque) && !ehExcluido;
    const fotoCapa = imovel.fotos?.[0] || IMAGEM_PADRAO;
    const temQueda =
        Number(imovel.preco_anterior || 0) > Number(imovel.preco || 0) &&
        Number(imovel.preco || 0) > 0;

    return (
        <article
            className={`flex flex-col items-start justify-between gap-4 rounded-xl p-4 transition-colors sm:flex-row sm:items-center ${obterClasseCardImovel(
                ehExcluido,
                ehDestaque
            )}`}
        >
            <div className="flex min-w-0 flex-1 items-start gap-4 sm:items-center">
                <img
                    src={fotoCapa}
                    alt={imovel.titulo}
                    onError={(e) => {
                        e.target.onerror = null;
                        e.target.src = IMAGEM_PADRAO;
                    }}
                    className={`h-24 w-24 shrink-0 rounded-lg bg-sage object-cover ${
                        ativo ? '' : 'opacity-65 grayscale'
                    }`}
                />

                <div className="min-w-0 flex-1">
                    <BadgesImovelCarteira
                        ehExcluido={ehExcluido}
                        ehDestaque={ehDestaque}
                        ativo={ativo}
                        modalidade={imovel.modalidade}
                        tipo={imovel.tipo}
                        codigo={imovel.codigo_original}
                    />

                    <h3 className="truncate text-sm font-bold text-ink sm:text-base">
                        {imovel.titulo}
                    </h3>

                    <p className="mt-0.5 truncate text-xs text-muted">
                        {imovel.bairro} · {imovel.cidade} | {imovel.quartos || 0} qts ·{' '}
                        {imovel.banheiros || 0} banh · {imovel.vagas || 0} vagas
                    </p>

                    <div className="mt-2 flex flex-wrap items-center gap-3">
                        <div className="flex items-baseline gap-2">
                            <span className="text-base font-bold text-ink">
                                {formatarMoeda(imovel.preco)}
                            </span>
                            {temQueda && (
                                <span className="inline-flex items-center gap-0.5 text-xs font-bold text-[#774708]">
                                    <TrendingDown size={12} />
                                    <span className="font-normal text-muted line-through">
                                        {formatarMoeda(imovel.preco_anterior)}
                                    </span>
                                </span>
                            )}
                        </div>

                        <span className="inline-flex items-center gap-1 rounded-md bg-sage px-2 py-0.5 text-xs font-bold text-forest">
                            <MousePointerClick size={12} />
                            <span>{imovel.cliques || 0} cliques</span>
                        </span>
                    </div>
                </div>
            </div>

            <AcoesImovelCarteira
                ehExcluido={ehExcluido}
                ehDestaque={ehDestaque}
                ativo={ativo}
                imovel={imovel}
                onImpulsionar={onImpulsionar}
                onEditar={onEditar}
                onAlternarStatus={onAlternarStatus}
                onExcluir={onExcluir}
                onReativar={onReativar}
            />
        </article>
    );
};

const AbaCarteiraImoveis = ({
    imoveis,
    carregandoImoveis,
    onNovoImovel,
    onEditarImovel,
    onAlternarStatus,
    onImpulsionar,
    onExcluirImovel,
    onReativarImovel,
}) => {
    const [busca, setBusca] = useState('');
    const [filtroStatus, setFiltroStatus] = useState('todos');

    const totalCarteira = imoveis.filter((i) => !i.excluido).length;
    const totalAtivos = imoveis.filter((i) => !i.excluido && i.ativo !== false).length;
    const totalPausados = imoveis.filter((i) => !i.excluido && i.ativo === false).length;
    const totalArquivados = imoveis.filter((i) => Boolean(i.excluido)).length;

    const opcoesFiltro = [
        { id: 'todos', label: `Carteira Ativa (${totalCarteira})` },
        { id: 'ativos', label: `Ativos (${totalAtivos})` },
        { id: 'inativos', label: `Pausados (${totalPausados})` },
        { id: 'arquivados', label: `Histórico / Arquivados (${totalArquivados})` },
    ];

    const filtrados = useMemo(
        () => filtrarImoveisCarteira(imoveis, busca, filtroStatus),
        [imoveis, busca, filtroStatus]
    );

    const mensagemVazia = useMemo(() => {
        if (imoveis.length === 0) {
            return {
                titulo: 'Você ainda não cadastrou imóveis próprios',
                subtitulo:
                    'Clique no botão abaixo para publicar seu primeiro imóvel com fotos, valor e contato direto no seu WhatsApp.',
            };
        }
        if (filtroStatus === 'arquivados') {
            return {
                titulo: 'Nenhum imóvel arquivado no histórico',
                subtitulo:
                    'Quando você mover um imóvel alugado ou vendido para o histórico, ele aparecerá aqui com todos os cliques preservados para você reativá-lo com 1 clique.',
            };
        }
        return {
            titulo: 'Nenhum imóvel encontrado para este filtro',
            subtitulo: 'Tente limpar o termo de busca ou alternar o filtro de status.',
        };
    }, [imoveis.length, filtroStatus]);

    return (
        <div className="space-y-4">
            <div className="flex flex-col items-stretch justify-between gap-3 rounded-xl border border-line bg-white p-4 sm:flex-row sm:items-center">
                <div className="relative flex-1">
                    <Search
                        size={16}
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
                    />
                    <input
                        type="text"
                        aria-label="Buscar nos meus imóveis"
                        placeholder="Buscar por título, código ou bairro..."
                        value={busca}
                        onChange={(e) => setBusca(e.target.value)}
                        className="min-h-10 w-full rounded-lg border border-line bg-white pl-9 pr-4 text-xs text-ink focus:border-forest focus:outline-none sm:text-sm"
                    />
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                    {opcoesFiltro.map((op) => (
                        <button
                            key={op.id}
                            type="button"
                            onClick={() => setFiltroStatus(op.id)}
                            className={`min-h-10 rounded-lg border px-3 text-xs font-bold transition-colors ${
                                filtroStatus === op.id
                                    ? 'border-forest bg-forest text-white'
                                    : 'border-line bg-paper text-ink hover:bg-sage'
                            }`}
                        >
                            {op.label}
                        </button>
                    ))}
                </div>
            </div>

            {carregandoImoveis && (
                <div className="rounded-xl border border-line bg-white p-12 text-center text-sm text-muted">
                    Carregando sua carteira de imóveis...
                </div>
            )}

            {!carregandoImoveis && filtrados.length === 0 && (
                <div className="rounded-xl border border-line bg-white p-12 text-center">
                    <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-lg bg-sage text-forest">
                        <Home size={24} />
                    </div>
                    <h3 className="font-display text-2xl text-ink">
                        {mensagemVazia.titulo}
                    </h3>
                    <p className="mx-auto mt-1 max-w-md text-sm text-muted">
                        {mensagemVazia.subtitulo}
                    </p>
                    {imoveis.length === 0 && (
                        <button
                            type="button"
                            onClick={onNovoImovel}
                            className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-lg bg-forest px-6 text-sm font-bold text-white transition-colors hover:bg-forest-hover"
                        >
                            <Plus size={18} />
                            <span>Cadastrar meu primeiro imóvel</span>
                        </button>
                    )}
                </div>
            )}

            {!carregandoImoveis &&
                filtrados.map((imovel) => (
                    <ItemImovelCarteira
                        key={imovel.id_unico}
                        imovel={imovel}
                        onEditar={onEditarImovel}
                        onAlternarStatus={onAlternarStatus}
                        onImpulsionar={onImpulsionar}
                        onExcluir={onExcluirImovel}
                        onReativar={onReativarImovel}
                    />
                ))}
        </div>
    );
};

const FormularioContatoProfissional = ({ formPerfil, onChangeCampo, onSalvarPerfil, salvando }) => (
    <form
        onSubmit={onSalvarPerfil}
        className="space-y-5 rounded-xl border border-line bg-white p-6 sm:p-8"
    >
        <div>
            <h2 className="font-display text-2xl text-ink">
                Meus dados comerciais
            </h2>
            <p className="mt-1 text-sm text-muted">
                Estes dados serão exibidos nos seus imóveis para que os clientes entrem em contato direto com você (mesmo sem site próprio).
            </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
                <label
                    htmlFor="perfil-input-nome"
                    className="mb-1.5 block text-sm font-bold text-ink"
                >
                    Nome do responsável / corretor
                </label>
                <input
                    id="perfil-input-nome"
                    type="text"
                    value={formPerfil.nome}
                    onChange={(e) => onChangeCampo('nome', e.target.value)}
                    className="min-h-11 w-full rounded-lg border border-line bg-white px-3.5 text-sm text-ink focus:border-forest focus:outline-none"
                />
            </div>

            <div>
                <label
                    htmlFor="perfil-input-creci"
                    className="mb-1.5 block text-sm font-bold text-ink"
                >
                    Registro CRECI
                </label>
                <div className="relative">
                    <Award size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
                    <input
                        id="perfil-input-creci"
                        type="text"
                        placeholder="Ex: MG-12345"
                        value={formPerfil.creci}
                        onChange={(e) => onChangeCampo('creci', e.target.value)}
                        className="min-h-11 w-full rounded-lg border border-line bg-white pl-10 pr-3.5 text-sm text-ink focus:border-forest focus:outline-none"
                    />
                </div>
            </div>

            <div>
                <label
                    htmlFor="perfil-input-whatsapp"
                    className="mb-1.5 block text-sm font-bold text-ink"
                >
                    WhatsApp para receber leads
                </label>
                <div className="relative">
                    <Phone size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
                    <input
                        id="perfil-input-whatsapp"
                        type="text"
                        placeholder="Ex: (32) 99999-9999"
                        value={formPerfil.whatsapp}
                        onChange={(e) => onChangeCampo('whatsapp', e.target.value)}
                        className="min-h-11 w-full rounded-lg border border-line bg-white pl-10 pr-3.5 text-sm text-ink focus:border-forest focus:outline-none"
                    />
                </div>
            </div>

            <div>
                <label
                    htmlFor="perfil-input-telefone"
                    className="mb-1.5 block text-sm font-bold text-ink"
                >
                    Telefone fixo / secundário
                </label>
                <div className="relative">
                    <Phone size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
                    <input
                        id="perfil-input-telefone"
                        type="text"
                        placeholder="Ex: (32) 3371-0000"
                        value={formPerfil.telefone}
                        onChange={(e) => onChangeCampo('telefone', e.target.value)}
                        className="min-h-11 w-full rounded-lg border border-line bg-white pl-10 pr-3.5 text-sm text-ink focus:border-forest focus:outline-none"
                    />
                </div>
            </div>

            <div>
                <label
                    htmlFor="perfil-input-email"
                    className="mb-1.5 block text-sm font-bold text-ink"
                >
                    E-mail comercial
                </label>
                <div className="relative">
                    <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
                    <input
                        id="perfil-input-email"
                        type="email"
                        placeholder="contato@exemplo.com.br"
                        value={formPerfil.email}
                        onChange={(e) => onChangeCampo('email', e.target.value)}
                        className="min-h-11 w-full rounded-lg border border-line bg-white pl-10 pr-3.5 text-sm text-ink focus:border-forest focus:outline-none"
                    />
                </div>
            </div>

            <div>
                <label
                    htmlFor="perfil-input-site"
                    className="mb-1.5 block text-sm font-bold text-ink"
                >
                    Site ou Instagram (opcional)
                </label>
                <div className="relative">
                    <Globe size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
                    <input
                        id="perfil-input-site"
                        type="text"
                        placeholder="https://instagram.com/seuperfil"
                        value={formPerfil.site_externo}
                        onChange={(e) => onChangeCampo('site_externo', e.target.value)}
                        className="min-h-11 w-full rounded-lg border border-line bg-white pl-10 pr-3.5 text-sm text-ink focus:border-forest focus:outline-none"
                    />
                </div>
            </div>
        </div>

        <div className="flex justify-end pt-2">
            <button
                type="submit"
                disabled={salvando}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-forest px-6 text-sm font-bold text-white transition-colors hover:bg-forest-hover disabled:opacity-60"
            >
                <Save size={16} />
                <span>{salvando ? 'Salvando alterações...' : 'Salvar dados de contato'}</span>
            </button>
        </div>
    </form>
);

const FormularioAlterarSenha = ({ formSenha, onChangeSenha, onSalvarSenha, salvando }) => (
    <form
        onSubmit={onSalvarSenha}
        className="space-y-5 rounded-xl border border-line bg-white p-6 sm:p-8"
    >
        <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sage text-forest">
                <Lock size={18} />
            </div>
            <div>
                <h2 className="font-display text-xl text-ink">
                    Alterar senha
                </h2>
                <p className="text-xs text-muted">
                    Mantenha sua conta segura atualizando sua senha periodicamente.
                </p>
            </div>
        </div>

        <div className="space-y-4">
            <div>
                <label
                    htmlFor="perfil-input-senha-atual"
                    className="mb-1.5 block text-sm font-bold text-ink"
                >
                    Senha atual
                </label>
                <input
                    id="perfil-input-senha-atual"
                    type="password"
                    autoComplete="current-password"
                    value={formSenha.senha_atual}
                    onChange={(e) => onChangeSenha('senha_atual', e.target.value)}
                    className="min-h-11 w-full rounded-lg border border-line bg-white px-3.5 text-sm text-ink focus:border-forest focus:outline-none"
                />
            </div>

            <div>
                <label
                    htmlFor="perfil-input-nova-senha"
                    className="mb-1.5 block text-sm font-bold text-ink"
                >
                    Nova senha (mín. 6 caracteres)
                </label>
                <input
                    id="perfil-input-nova-senha"
                    type="password"
                    autoComplete="new-password"
                    value={formSenha.nova_senha}
                    onChange={(e) => onChangeSenha('nova_senha', e.target.value)}
                    className="min-h-11 w-full rounded-lg border border-line bg-white px-3.5 text-sm text-ink focus:border-forest focus:outline-none"
                />
            </div>
        </div>

        <button
            type="submit"
            disabled={salvando}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-forest px-5 text-sm font-bold text-white transition-colors hover:bg-forest-hover disabled:opacity-60"
        >
            <Lock size={15} />
            <span>{salvando ? 'Atualizando...' : 'Atualizar senha'}</span>
        </button>
    </form>
);

const PainelCorretor = () => {
    const navigate = useNavigate();
    const [abaAtiva, setAbaAtiva] = useState('imoveis');
    const [corretor, setCorretor] = useState(() => obterPerfilCorretorLocal());
    const [resumoConta, setResumoConta] = useState({
        imoveis_ativos: 0,
        imoveis_inativos: 0,
        cliques_totais: 0,
    });
    const [metricas, setMetricas] = useState(null);
    const [meusImoveis, setMeusImoveis] = useState([]);
    const [carregando, setCarregando] = useState(true);
    const [carregandoImoveis, setCarregandoImoveis] = useState(true);
    const [salvando, setSalvando] = useState(false);
    const [mensagemSucesso, setMensagemSucesso] = useState('');
    const [mensagemErro, setMensagemErro] = useState('');

    // Modal de criação/edição de imóvel
    const [modalAberto, setModalAberto] = useState(false);
    const [imovelEmEdicao, setImovelEmEdicao] = useState(null);

    // Modal de impulsionamento
    const [imovelImpulsionar, setImovelImpulsionar] = useState(null);
    const [carregandoImpulsionamento, setCarregandoImpulsionamento] = useState(false);

    const [formPerfil, setFormPerfil] = useState({
        nome: '',
        creci: '',
        whatsapp: '',
        telefone: '',
        email: '',
        site_externo: '',
    });

    const [formSenha, setFormSenha] = useState({
        senha_atual: '',
        nova_senha: '',
    });

    const exibirFeedback = useCallback((sucesso, erro = '') => {
        setMensagemSucesso(sucesso);
        setMensagemErro(erro);
        if (sucesso) {
            setTimeout(() => setMensagemSucesso(''), 4000);
        }
    }, []);

    const recarregarCarteira = useCallback(async () => {
        setCarregandoImoveis(true);
        try {
            const [resPerfil, resImoveis, resMetricas] = await Promise.all([
                obterMeuPerfilCorretorApi(),
                listarMeusImoveisCorretorApi(),
                obterMetricasCorretorApi().catch(() => null),
            ]);
            if (resPerfil?.corretor) {
                setCorretor(resPerfil.corretor);
                atualizarPerfilCorretorLocal(resPerfil.corretor);
                setFormPerfil({
                    nome: resPerfil.corretor.nome || '',
                    creci: resPerfil.corretor.creci || '',
                    whatsapp: resPerfil.corretor.whatsapp || '',
                    telefone: resPerfil.corretor.telefone || '',
                    email: resPerfil.corretor.email || '',
                    site_externo: resPerfil.corretor.site_externo || '',
                });
            }
            if (resPerfil?.resumo_conta) {
                setResumoConta(resPerfil.resumo_conta);
            }
            if (Array.isArray(resImoveis?.data)) {
                setMeusImoveis(resImoveis.data);
            }
            if (resMetricas) {
                setMetricas(resMetricas);
            }
        } catch (error) {
            if (error.status === 401) {
                navigate('/corretor/login', { replace: true });
            }
        } finally {
            setCarregando(false);
            setCarregandoImoveis(false);
        }
    }, [navigate]);

    useEffect(() => {
        if (!estaAutenticadoCorretor()) {
            navigate('/corretor/login', { replace: true });
            return;
        }
        void recarregarCarteira();
    }, [navigate, recarregarCarteira]);

    const handleLogout = () => {
        encerrarSessaoCorretor();
        navigate('/corretor/login', { replace: true });
    };

    const handleAbrirNovoImovel = () => {
        setImovelEmEdicao(null);
        setModalAberto(true);
    };

    const handleAbrirEdicaoImovel = (imovel) => {
        setImovelEmEdicao(imovel);
        setModalAberto(true);
    };

    const handleSalvarImovelModal = async (payload) => {
        exibirFeedback('', '');
        setSalvando(true);
        try {
            if (imovelEmEdicao?.id_unico) {
                await editarImovelCorretorApi(imovelEmEdicao.id_unico, payload);
                exibirFeedback('Imóvel atualizado com sucesso!');
            } else {
                await cadastrarImovelCorretorApi(payload);
                exibirFeedback('Novo imóvel publicado com sucesso!');
            }
            setModalAberto(false);
            setImovelEmEdicao(null);
            await recarregarCarteira();
        } catch (error) {
            exibirFeedback('', error.message || 'Erro ao salvar o imóvel.');
        } finally {
            setSalvando(false);
        }
    };

    const handleAlternarStatusImovel = async (imovel) => {
        const novoAtivo = imovel.ativo === false;
        exibirFeedback('', '');
        try {
            await alterarStatusImovelCorretorApi(imovel.id_unico, novoAtivo);
            exibirFeedback(
                novoAtivo ? 'Imóvel reativado na vitrine!' : 'Imóvel pausado com sucesso.'
            );
            await recarregarCarteira();
        } catch (error) {
            exibirFeedback('', error.message || 'Erro ao alterar status do imóvel.');
        }
    };

    const handleExcluirImovel = async (imovel) => {
        const confirmar = globalThis.confirm(
            `Deseja mover o imóvel "${imovel.titulo}" (Cód. ${imovel.codigo_original}) para o histórico de arquivados?\n\nO histórico de cliques e métricas de leads será preservado permanentemente e você poderá reativá-lo a qualquer momento quando o imóvel voltar a ficar vago/disponível.`
        );
        if (!confirmar) return;

        exibirFeedback('', '');
        try {
            await excluirImovelCorretorApi(imovel.id_unico);
            exibirFeedback('Imóvel movido para o histórico de arquivados com sucesso.');
            await recarregarCarteira();
        } catch (error) {
            exibirFeedback('', error.message || 'Erro ao arquivar o imóvel.');
        }
    };

    const handleReativarImovel = async (imovel) => {
        exibirFeedback('', '');
        try {
            await reativarImovelCorretorApi(imovel.id_unico);
            exibirFeedback(
                `Imóvel "${imovel.titulo}" restaurado e reativado na sua vitrine com sucesso!`
            );
            await recarregarCarteira();
        } catch (error) {
            exibirFeedback('', error.message || 'Erro ao reativar o imóvel.');
        }
    };

    const handleAbrirImpulsionar = (imovel) => {
        setImovelImpulsionar(imovel);
    };

    const handleConfirmarImpulsionamento = async (idUnico, { dias, plano }) => {
        setCarregandoImpulsionamento(true);
        try {
            const res = await impulsionarImovelCorretorApi(idUnico, { dias, plano });
            exibirFeedback(res.mensagem || 'Imóvel impulsionado com sucesso!');
            await recarregarCarteira();
        } finally {
            setCarregandoImpulsionamento(false);
        }
    };

    const handleCancelarImpulsionamento = async (idUnico) => {
        setCarregandoImpulsionamento(true);
        try {
            const res = await cancelarImpulsionamentoCorretorApi(idUnico);
            exibirFeedback(res.mensagem || 'Impulsionamento cancelado.');
            await recarregarCarteira();
        } finally {
            setCarregandoImpulsionamento(false);
        }
    };

    const handleSalvarPerfil = async (e) => {
        e.preventDefault();
        exibirFeedback('', '');
        setSalvando(true);
        try {
            const res = await atualizarPerfilCorretorApi(formPerfil);
            if (res?.corretor) {
                setCorretor(res.corretor);
                atualizarPerfilCorretorLocal(res.corretor);
            }
            exibirFeedback('Dados de contato atualizados com sucesso!');
        } catch (error) {
            exibirFeedback('', error.message || 'Erro ao salvar alterações.');
        } finally {
            setSalvando(false);
        }
    };

    const handleSalvarSenha = async (e) => {
        e.preventDefault();
        exibirFeedback('', '');
        if (!formSenha.senha_atual || !formSenha.nova_senha) {
            exibirFeedback('', 'Informe sua senha atual e a nova senha.');
            return;
        }
        if (formSenha.nova_senha.length < 6) {
            exibirFeedback('', 'A nova senha deve ter pelo menos 6 caracteres.');
            return;
        }

        setSalvando(true);
        try {
            await atualizarPerfilCorretorApi(formSenha);
            setFormSenha({ senha_atual: '', nova_senha: '' });
            exibirFeedback('Senha alterada com sucesso!');
        } catch (error) {
            exibirFeedback('', error.message || 'Erro ao alterar a senha.');
        } finally {
            setSalvando(false);
        }
    };

    if (carregando && !corretor) {
        return (
            <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 text-center text-sm text-gray-500">
                Carregando painel do corretor...
            </main>
        );
    }

    const totalImoveisCarteira = meusImoveis.filter((i) => !i.excluido).length;

    return (
        <main className="mx-auto max-w-6xl px-4 py-9 sm:px-8 sm:py-12">
            <CabecalhoPainelCorretor
                corretor={corretor}
                onNovoImovel={handleAbrirNovoImovel}
                onLogout={handleLogout}
            />

            {mensagemSucesso && (
                <div className="mb-6 flex items-center gap-2.5 rounded-xl border border-[#d6dec8] bg-sage p-4 text-sm font-bold text-forest">
                    <CheckCircle2 size={18} className="shrink-0 text-forest" />
                    <span>{mensagemSucesso}</span>
                </div>
            )}

            {mensagemErro && (
                <div className="mb-6 flex items-center gap-2.5 rounded-xl border border-[#e6d4a8] bg-[#f7eedb] p-4 text-sm font-bold text-[#774708]">
                    <AlertCircle size={18} className="shrink-0 text-[#774708]" />
                    <span>{mensagemErro}</span>
                </div>
            )}

            <ResumoMetricasCorretor
                resumoConta={resumoConta}
                metricas={metricas}
            />

            {/* Navegação por Abas Internas */}
            <div className="mb-6 flex flex-wrap items-center gap-2 border-b border-line pb-3">
                <button
                    type="button"
                    onClick={() => setAbaAtiva('imoveis')}
                    className={`inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-bold transition-colors ${
                        abaAtiva === 'imoveis'
                            ? 'bg-forest text-white'
                            : 'border border-line bg-white text-ink hover:bg-sage'
                    }`}
                >
                    <Home size={16} />
                    <span>Meus imóveis ({totalImoveisCarteira})</span>
                </button>

                <button
                    type="button"
                    onClick={() => setAbaAtiva('perfil')}
                    className={`inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-bold transition-colors ${
                        abaAtiva === 'perfil'
                            ? 'bg-forest text-white'
                            : 'border border-line bg-white text-ink hover:bg-sage'
                    }`}
                >
                    <UserCog size={16} />
                    <span>Meus dados &amp; senha</span>
                </button>
            </div>

            {abaAtiva === 'imoveis' && (
                <AbaCarteiraImoveis
                    imoveis={meusImoveis}
                    carregandoImoveis={carregandoImoveis}
                    onNovoImovel={handleAbrirNovoImovel}
                    onEditarImovel={handleAbrirEdicaoImovel}
                    onAlternarStatus={handleAlternarStatusImovel}
                    onImpulsionar={handleAbrirImpulsionar}
                    onExcluirImovel={handleExcluirImovel}
                    onReativarImovel={handleReativarImovel}
                />
            )}

            {abaAtiva === 'perfil' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    <div className="lg:col-span-8">
                        <FormularioContatoProfissional
                            formPerfil={formPerfil}
                            onChangeCampo={(campo, valor) =>
                                setFormPerfil((prev) => ({ ...prev, [campo]: valor }))
                            }
                            onSalvarPerfil={handleSalvarPerfil}
                            salvando={salvando}
                        />
                    </div>

                    <div className="lg:col-span-4 space-y-6">
                        <FormularioAlterarSenha
                            formSenha={formSenha}
                            onChangeSenha={(campo, valor) =>
                                setFormSenha((prev) => ({ ...prev, [campo]: valor }))
                            }
                            onSalvarSenha={handleSalvarSenha}
                            salvando={salvando}
                        />
                    </div>
                </div>
            )}

            <ModalImovelCorretor
                aberto={modalAberto}
                imovelEdicao={imovelEmEdicao}
                corretor={corretor}
                salvando={salvando}
                onFechar={() => {
                    setModalAberto(false);
                    setImovelEmEdicao(null);
                }}
                onSalvar={handleSalvarImovelModal}
            />

            <ModalImpulsionarImovel
                imovel={imovelImpulsionar}
                onClose={() => setImovelImpulsionar(null)}
                onConfirmarImpulsionamento={handleConfirmarImpulsionamento}
                onCancelarImpulsionamento={handleCancelarImpulsionamento}
                carregando={carregandoImpulsionamento}
            />
        </main>
    );
};

export default PainelCorretor;
