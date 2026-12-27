import { MapPin, BedDouble, Bath, Car, Ruler, TrendingDown, Star, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { normalizarUrlFoto, FOTO_FALLBACK } from '../utils/imagem';

const formatMoney = (value) => {
    if (!value || value <= 0) return 'Sob consulta';
    return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
};

const obterLabelQuartos = (quartos, suites) => {
    const base = quartos === 1 ? 'quarto' : 'quartos';
    if (suites > 0) {
        return `${quartos} ${base} (${suites} ${suites > 1 ? 'suítes' : 'suíte'})`;
    }
    return `${quartos} ${base}`;
};

const obterEnderecoCurto = (imovel) => {
    if (imovel.bairro && imovel.bairro !== 'Não Informado') {
        return `${imovel.bairro}, ${imovel.cidade}`;
    }
    return imovel.cidade;
};

const obterMetricasCard = (imovel) => {
    const fotoCapa = imovel.fotos?.length > 0 ? normalizarUrlFoto(imovel.fotos[0]) : FOTO_FALLBACK;
    const subtipo = imovel.extras?.subtipo;
    const tipoLower = (imovel.tipo || '').toLowerCase();
    const exibirSubtipo = Boolean(
        subtipo && subtipo !== 'Padrão' && subtipo.toLowerCase() !== tipoLower
    );
    const suites = imovel.extras?.suites || 0;
    const areaExibida = imovel.area_util || imovel.area_total || 0;
    const baixouPreco = Boolean(
        imovel.preco_anterior && imovel.preco > 0 && imovel.preco_anterior > imovel.preco
    );
    const percentualDesconto = baixouPreco
        ? Math.round(((imovel.preco_anterior - imovel.preco) / imovel.preco_anterior) * 100)
        : 0;
    const ehDestaque = Boolean(imovel.destaque);

    return {
        fotoCapa,
        subtipo,
        exibirSubtipo,
        suites,
        areaExibida,
        baixouPreco,
        percentualDesconto,
        ehDestaque,
    };
};

const ImovelCard = ({ imovel }) => {
    const {
        fotoCapa,
        subtipo,
        exibirSubtipo,
        suites,
        areaExibida,
        baixouPreco,
        percentualDesconto,
        ehDestaque,
    } = obterMetricasCard(imovel);

    const textoBadgeDesconto = percentualDesconto > 0 ? `-${percentualDesconto}%` : 'Baixou';
    const tituloQuartos = suites > 0 ? `${imovel.quartos} quartos (${suites} suíte${suites > 1 ? 's' : ''})` : 'Quartos';
    const labelQuartos = obterLabelQuartos(imovel.quartos || 0, suites);

    return (
        <article
            className={`group flex h-full min-w-0 flex-col overflow-hidden rounded-xl border bg-white transition-colors ${
                ehDestaque
                    ? 'border-forest ring-1 ring-lime'
                    : 'border-line hover:border-moss/60'
            }`}
        >
            <div className="relative aspect-[1.59] overflow-hidden bg-sage">
                <img
                    src={fotoCapa}
                    alt={imovel.titulo}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = FOTO_FALLBACK;
                    }}
                />

                <div className="absolute left-3 top-3 flex flex-wrap gap-1.5 pr-16">
                    <span className="rounded-md bg-white px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-ink shadow-sm">
                        {imovel.modalidade === 'VENDA' ? 'Venda' : 'Aluguel'}
                    </span>
                    {ehDestaque && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-lime px-2 py-1 text-[11px] font-bold text-forest shadow-sm">
                            <Star size={11} strokeWidth={2.2} fill="currentColor" />
                            Destaque
                        </span>
                    )}
                    <span className="rounded-md bg-white/95 px-2 py-1 text-[11px] font-semibold text-muted shadow-sm backdrop-blur-sm">
                        {imovel.tipo}
                        {exibirSubtipo ? ` · ${subtipo}` : ''}
                    </span>
                </div>

                <div className="absolute right-3 top-3 flex flex-col items-end gap-1">
                    {baixouPreco && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-[#774708] px-2 py-1 text-[11px] font-bold text-[#f7eedb] shadow-sm">
                            <TrendingDown size={12} />
                            {textoBadgeDesconto}
                        </span>
                    )}
                    {imovel.ativo === false && (
                        <span className="rounded-md border border-[#e6d4a8] bg-[#f7eedb] px-2 py-0.5 text-[10px] font-bold text-[#774708]">
                            Inativo
                        </span>
                    )}
                </div>

                {imovel.codigo_original && (
                    <span className="absolute bottom-2.5 right-2.5 rounded bg-ink/70 px-2 py-0.5 font-mono text-[10px] text-paper backdrop-blur-sm">
                        Cód. {imovel.codigo_original}
                    </span>
                )}
            </div>

            <div className="flex flex-1 flex-col p-4">
                {baixouPreco && (
                    <p className="mb-0.5 text-xs text-muted line-through">
                        {formatMoney(imovel.preco_anterior)}
                    </p>
                )}
                <div className="flex items-baseline gap-1.5">
                    <strong className="text-[22px] font-bold leading-none tracking-[-.04em] text-ink">
                        {formatMoney(imovel.preco)}
                    </strong>
                    {imovel.modalidade === 'ALUGUEL' && imovel.preco > 0 && (
                        <span className="text-sm text-muted">/ mês</span>
                    )}
                </div>

                <h3
                    className="mt-2 line-clamp-2 text-base font-bold leading-snug text-ink transition-colors group-hover:text-forest"
                    title={imovel.titulo}
                >
                    {imovel.titulo}
                </h3>

                <p className="mb-3.5 mt-1.5 flex items-start gap-1.5 text-sm text-muted">
                    <MapPin size={15} className="mt-0.5 shrink-0 text-moss" />
                    <span className="truncate">{obterEnderecoCurto(imovel)}</span>
                </p>

                <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-muted">
                    <span className="inline-flex items-center gap-1" title={tituloQuartos}>
                        <BedDouble size={15} strokeWidth={1.7} />
                        {labelQuartos}
                    </span>
                    <span className="inline-flex items-center gap-1" title="Banheiros">
                        <Bath size={15} strokeWidth={1.7} />
                        {imovel.banheiros} {imovel.banheiros === 1 ? 'banho' : 'banhos'}
                    </span>
                    <span className="inline-flex items-center gap-1" title="Vagas">
                        <Car size={15} strokeWidth={1.7} />
                        {imovel.vagas || 0}
                    </span>
                    {areaExibida > 0 && (
                        <span className="inline-flex items-center gap-1" title="Área">
                            <Ruler size={14} strokeWidth={1.7} />
                            {Math.round(areaExibida)} m²
                        </span>
                    )}
                </div>

                <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-2.5">
                    <span className="truncate text-sm text-muted" title={imovel.imobiliaria}>
                        {imovel.imobiliaria}
                    </span>
                    <Link
                        to={`/imovel/${imovel.id_unico}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-9 shrink-0 items-center gap-1 text-sm font-bold text-forest hover:underline"
                    >
                        Ver detalhes
                        <ArrowRight size={15} />
                    </Link>
                </div>
            </div>
        </article>
    );
};

export default ImovelCard;