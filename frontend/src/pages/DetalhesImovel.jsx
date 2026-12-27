import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getImovelDetalhes, registrarCliqueLead } from '../services/api';
import { normalizarUrlFoto, FOTO_FALLBACK } from '../utils/imagem';
import {
    MapPin,
    BedDouble,
    Bath,
    Car,
    Ruler,
    ArrowLeft,
    Share2,
    Calendar,
    Sparkles,
    Check,
    TrendingDown,
    History,
    Phone,
    Mail,
    Award,
} from 'lucide-react';

const formatarMoeda = (valor) => {
    if (!valor || valor <= 0) return 'Sob Consulta';
    return Number(valor).toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL',
    });
};

const construirLinkRastreado = (urlOriginal) => {
    if (!urlOriginal || urlOriginal.startsWith('#')) return '#';
    if (urlOriginal.includes('wa.me/')) return urlOriginal;
    const separador = urlOriginal.includes('?') ? '&' : '?';
    return `${urlOriginal}${separador}utm_source=matchlar&utm_medium=portal`;
};

const montarLinkWhatsappDireto = (whatsappBruto, imovel) => {
    const digitos = String(whatsappBruto || '').replaceAll(/\D/g, '');
    if (digitos.length < 10) return '';
    const ddiDigitos = digitos.length <= 11 ? `55${digitos}` : digitos;
    const texto = encodeURIComponent(
        `Olá! Vi o imóvel "${imovel.titulo}" (Cód. ${imovel.codigo_original}) no MatchLar e gostaria de mais informações.`
    );
    return `https://wa.me/${ddiDigitos}?text=${texto}`;
};

const formatarEnderecoCompleto = (imovel) => {
    const logradouro = imovel.extras?.logradouro;
    const numero = imovel.extras?.numero;
    const partes = [];

    if (logradouro) {
        partes.push(numero ? `${logradouro}, ${numero} - ` : `${logradouro} - `);
    }
    if (imovel.bairro && imovel.bairro !== 'Não Informado') {
        partes.push(`${imovel.bairro}, `);
    }
    partes.push(imovel.cidade || '');
    return partes.join('');
};

const GaleriaFotos = ({ fotos, fotoAtiva, onSelectFoto }) => {
    const listaFotos = Array.isArray(fotos) ? fotos.map(normalizarUrlFoto) : [];
    const fotoPrincipal = listaFotos[fotoAtiva] || FOTO_FALLBACK;

    return (
        <>
            <div className="relative mb-4 h-[380px] overflow-hidden rounded-xl border border-line bg-sage md:h-[500px]">
                <img
                    src={fotoPrincipal}
                    className="h-full w-full bg-ink object-contain"
                    alt="Foto Principal"
                    onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = FOTO_FALLBACK;
                    }}
                />
                {listaFotos.length > 0 && (
                    <div className="absolute bottom-4 right-4 rounded-md bg-ink/80 px-3 py-1 text-xs font-bold text-paper backdrop-blur-sm">
                        {fotoAtiva + 1} / {listaFotos.length}
                    </div>
                )}
            </div>

            {listaFotos.length > 1 && (
                <div className="custom-scrollbar mb-8 flex gap-2 overflow-x-auto pb-2">
                    {listaFotos.map((foto, idx) => (
                        <button
                            key={foto}
                            type="button"
                            onClick={() => onSelectFoto(idx)}
                            className={`h-20 w-20 shrink-0 overflow-hidden rounded-lg border-2 transition-all ${
                                fotoAtiva === idx
                                    ? 'border-forest opacity-100'
                                    : 'border-transparent opacity-65 hover:opacity-100'
                            }`}
                        >
                            <img
                                src={foto}
                                className="h-full w-full object-cover"
                                alt=""
                                onError={(e) => {
                                    e.currentTarget.onerror = null;
                                    e.currentTarget.src = FOTO_FALLBACK;
                                }}
                            />
                        </button>
                    ))}
                </div>
            )}
        </>
    );
};

const ListaDiferenciais = ({ salas, atributosStr }) => {
    const atributos = atributosStr
        ? atributosStr
              .split(',')
              .map((a) => a.trim())
              .filter(Boolean)
        : [];

    return (
        <div className="mb-6 flex flex-wrap gap-2">
            {salas > 0 && (
                <span className="rounded-md border border-[#d6dec8] bg-sage px-3 py-1.5 text-xs font-bold text-forest">
                    {salas} {salas > 1 ? 'Salas' : 'Sala'}
                </span>
            )}
            {atributos.length > 0 ? (
                atributos.map((attr) => (
                    <span
                        key={attr}
                        className="rounded-md border border-[#d6dec8] bg-sage/80 px-3 py-1.5 text-xs font-semibold text-ink"
                    >
                        {attr}
                    </span>
                ))
            ) : (
                salas === 0 && (
                    <p className="text-sm italic text-muted">
                        Nenhum atributo adicional informado.
                    </p>
                )
            )}
        </div>
    );
};

const SecaoHistoricoPrecos = ({ historicoPrecos }) => {
    if (!Array.isArray(historicoPrecos) || historicoPrecos.length <= 1) {
        return null;
    }

    return (
        <div className="mt-6 border-t border-line pt-6">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-ink">
                <History size={16} className="text-forest" />
                Histórico de Preços Capturados
            </h3>
            <div className="space-y-2">
                {historicoPrecos.map((reg) => (
                    <div
                        key={`${reg.data || 'sem-data'}-${reg.preco}`}
                        className="flex items-center justify-between rounded-lg border border-line bg-paper px-3 py-2 text-xs"
                    >
                        <span className="text-muted">
                            {reg.data ? new Date(reg.data).toLocaleDateString('pt-BR') : '-'}
                        </span>
                        <span className="font-bold text-ink">{formatarMoeda(reg.preco)}</span>
                    </div>
                ))}
            </div>
        </div>
    );
};

const DetalhesImovel = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [imovel, setImovel] = useState(null);
    const [loading, setLoading] = useState(true);
    const [fotoAtiva, setFotoAtiva] = useState(0);
    const [copiado, setCopiado] = useState(false);

    useEffect(() => {
        getImovelDetalhes(id)
            .then((data) => setImovel(data))
            .catch((err) => console.error(err))
            .finally(() => setLoading(false));
    }, [id]);

    const compartilhar = () => {
        if (navigator.clipboard) {
            navigator.clipboard
                .writeText(window.location.href)
                .then(() => {
                    setCopiado(true);
                    setTimeout(() => setCopiado(false), 2000);
                })
                .catch(() => {});
        }
    };

    if (loading) {
        return (
            <div className="flex h-[70vh] items-center justify-center">
                <div className="h-10 w-10 animate-spin rounded-full border-2 border-sage border-t-forest"></div>
            </div>
        );
    }

    if (!imovel) {
        return (
            <div className="mx-auto max-w-xl px-4 py-20 text-center">
                <h2 className="font-display text-3xl text-ink">Imóvel não encontrado</h2>
                <p className="mt-2 text-sm text-muted">O anúncio pode ter sido removido ou o endereço está incorreto.</p>
                <button
                    type="button"
                    onClick={() => navigate('/')}
                    className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-lg bg-forest px-5 text-sm font-bold text-white hover:bg-forest-hover"
                >
                    <ArrowLeft size={16} /> Voltar para a busca
                </button>
            </div>
        );
    }

    const subtipo = imovel.extras?.subtipo;
    const exibirSubtipo = Boolean(subtipo && subtipo !== 'Padrão' && subtipo !== imovel.tipo);
    const suites = imovel.extras?.suites || 0;
    const salas = imovel.extras?.salas || 0;
    const baixouPreco = Boolean(
        imovel.preco_anterior && imovel.preco > 0 && imovel.preco_anterior > imovel.preco
    );

    return (
        <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8 xl:px-12">
            <button
                type="button"
                onClick={() => navigate(-1)}
                className="mb-6 inline-flex min-h-10 items-center text-sm font-bold text-muted transition-colors hover:text-forest"
            >
                <ArrowLeft size={18} className="mr-1.5" /> Voltar para a busca
            </button>

            <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
                <div className="lg:col-span-2">
                    <GaleriaFotos
                        fotos={imovel.fotos}
                        fotoAtiva={fotoAtiva}
                        onSelectFoto={setFotoAtiva}
                    />

                    <div className="mb-8 rounded-xl border border-line bg-white p-6 md:p-8">
                        <div className="mb-4 flex flex-wrap items-start justify-between gap-4">
                            <div>
                                <div className="mb-3 flex flex-wrap items-center gap-2">
                                    <span className="rounded-md bg-sage px-3 py-1 text-xs font-bold text-forest">
                                        {imovel.tipo}
                                    </span>
                                    {imovel.destaque && (
                                        <span className="flex items-center gap-1 rounded-md bg-lime px-3 py-1 text-xs font-bold text-forest">
                                            <Sparkles size={13} /> Imóvel em Destaque
                                        </span>
                                    )}
                                    {exibirSubtipo && (
                                        <span className="rounded-md border border-line bg-paper px-3 py-1 text-xs font-semibold text-ink">
                                            {subtipo}
                                        </span>
                                    )}
                                    {baixouPreco && (
                                        <span className="flex items-center gap-1 rounded-md border border-[#e6d4a8] bg-[#f7eedb] px-3 py-1 text-xs font-bold text-[#774708]">
                                            <TrendingDown size={13} /> Redução de Preço
                                        </span>
                                    )}
                                    {imovel.ativo === false && (
                                        <span className="rounded-md border border-[#e6d4a8] bg-[#f7eedb] px-3 py-1 text-xs font-bold text-[#774708]">
                                            Descontinuado
                                        </span>
                                    )}
                                </div>
                                <h1 className="mb-2 font-display text-2xl leading-tight tracking-[-.03em] text-ink md:text-4xl">
                                    {imovel.titulo}
                                </h1>
                                <p className="flex items-center gap-2 text-sm text-muted">
                                    <MapPin size={17} className="shrink-0 text-moss" />
                                    <span>{formatarEnderecoCompleto(imovel)}</span>
                                </p>
                            </div>
                        </div>

                        <div className="mb-6 grid grid-cols-2 gap-3 border-y border-line py-6 sm:grid-cols-3 md:grid-cols-6">
                            <div className="rounded-lg border border-line bg-paper p-3 text-center">
                                <BedDouble className="mx-auto mb-1.5 text-forest" size={20} />
                                <div className="text-lg font-bold text-ink">
                                    {imovel.quartos}
                                </div>
                                <div className="text-[11px] font-bold uppercase tracking-wide text-muted">
                                    Quartos
                                </div>
                            </div>
                            <div className="rounded-lg border border-line bg-paper p-3 text-center">
                                <Sparkles className="mx-auto mb-1.5 text-forest" size={20} />
                                <div className="text-lg font-bold text-ink">{suites}</div>
                                <div className="text-[11px] font-bold uppercase tracking-wide text-muted">
                                    Suítes
                                </div>
                            </div>
                            <div className="rounded-lg border border-line bg-paper p-3 text-center">
                                <Bath className="mx-auto mb-1.5 text-forest" size={20} />
                                <div className="text-lg font-bold text-ink">
                                    {imovel.banheiros}
                                </div>
                                <div className="text-[11px] font-bold uppercase tracking-wide text-muted">
                                    Banheiros
                                </div>
                            </div>
                            <div className="rounded-lg border border-line bg-paper p-3 text-center">
                                <Car className="mx-auto mb-1.5 text-forest" size={20} />
                                <div className="text-lg font-bold text-ink">
                                    {imovel.vagas}
                                </div>
                                <div className="text-[11px] font-bold uppercase tracking-wide text-muted">
                                    Vagas
                                </div>
                            </div>
                            <div className="rounded-lg border border-line bg-paper p-3 text-center">
                                <Ruler className="mx-auto mb-1.5 text-forest" size={20} />
                                <div className="text-lg font-bold text-ink">
                                    {imovel.area_util ? `${imovel.area_util} m²` : '-'}
                                </div>
                                <div className="text-[11px] font-bold uppercase tracking-wide text-muted">
                                    Área Útil
                                </div>
                            </div>
                            <div className="rounded-lg border border-line bg-paper p-3 text-center">
                                <Ruler className="mx-auto mb-1.5 text-forest" size={20} />
                                <div className="text-lg font-bold text-ink">
                                    {imovel.area_total ? `${imovel.area_total} m²` : '-'}
                                </div>
                                <div className="text-[11px] font-bold uppercase tracking-wide text-muted">
                                    Área Terreno
                                </div>
                            </div>
                        </div>

                        {imovel.descricao && (
                            <div className="mb-6">
                                <h3 className="mb-2 font-display text-2xl text-ink">
                                    Descrição do imóvel
                                </h3>
                                <p className="whitespace-pre-line text-sm leading-relaxed text-muted">
                                    {imovel.descricao}
                                </p>
                            </div>
                        )}

                        <h3 className="mb-3 font-display text-xl text-ink">
                            Diferenciais e informações adicionais
                        </h3>
                        <ListaDiferenciais salas={salas} atributosStr={imovel.extras?.atributos} />

                        <SecaoHistoricoPrecos historicoPrecos={imovel.historico_precos} />

                        <div className="mt-8 flex flex-wrap items-center gap-4 border-t border-line pt-4 text-xs text-muted">
                            {imovel.criado_em && (
                                <span className="flex items-center gap-1.5">
                                    <Calendar size={13} /> Capturado desde:{' '}
                                    {new Date(imovel.criado_em).toLocaleDateString('pt-BR')}
                                </span>
                            )}
                            {imovel.last_updated && (
                                <span className="flex items-center gap-1.5">
                                    <Calendar size={13} /> Última verificação:{' '}
                                    {new Date(imovel.last_updated).toLocaleDateString('pt-BR')}
                                </span>
                            )}
                        </div>
                    </div>
                </div>

                <div className="lg:col-span-1">
                    <div className="sticky top-[88px] space-y-4">
                        <div className="rounded-xl border border-line bg-white p-6">
                            <p className="mb-1 text-xs font-bold uppercase tracking-[.12em] text-muted">
                                Valor de {imovel.modalidade}
                            </p>
                            {baixouPreco && (
                                <p className="text-sm font-medium text-muted line-through">
                                    De {formatarMoeda(imovel.preco_anterior)}
                                </p>
                            )}
                            <p className="mb-6 font-display text-3xl tracking-[-.04em] text-ink md:text-4xl">
                                {formatarMoeda(imovel.preco)}
                            </p>

                            <CartaoContatoCorretor
                                contato={imovel.contato_corretor}
                                imobiliaria={imovel.imobiliaria}
                            />

                            <BotoesAcaoImovel imovel={imovel} />

                            <button
                                type="button"
                                onClick={compartilhar}
                                className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-line bg-white text-center text-sm font-bold text-ink transition-colors hover:bg-sage"
                            >
                                {copiado ? (
                                    <>
                                        <Check size={17} className="text-forest" /> Link copiado!
                                    </>
                                ) : (
                                    <>
                                        <Share2 size={17} /> Compartilhar
                                    </>
                                )}
                            </button>
                        </div>

                        <div className="rounded-xl border border-[#d6dec8] bg-sage p-4">
                            <p className="text-sm text-ink">
                                <strong>Dica:</strong> Ao entrar em contato com{' '}
                                <strong>{imovel.imobiliaria}</strong>, informe o código{' '}
                                <strong>{imovel.codigo_original}</strong>.
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

const CartaoContatoCorretor = ({ contato, imobiliaria }) => {
    if (!contato) return null;

    return (
        <div className="mb-5 space-y-1.5 rounded-lg border border-line bg-paper p-3.5 text-xs text-ink">
            <div className="flex items-center justify-between font-bold text-ink">
                <span>{contato.nome || imobiliaria}</span>
                {contato.creci && (
                    <span className="inline-flex items-center gap-1 rounded bg-lime px-2 py-0.5 text-[10px] font-bold text-forest">
                        <Award size={11} />
                        CRECI {contato.creci}
                    </span>
                )}
            </div>
            {contato.whatsapp && (
                <p className="flex items-center gap-1.5 text-muted">
                    <Phone size={13} className="text-forest" />
                    <span>WhatsApp: {contato.whatsapp}</span>
                </p>
            )}
            {contato.telefone && (
                <p className="flex items-center gap-1.5 text-muted">
                    <Phone size={13} className="text-moss" />
                    <span>Tel: {contato.telefone}</span>
                </p>
            )}
            {contato.email && (
                <p className="flex items-center gap-1.5 truncate text-muted">
                    <Mail size={13} className="text-moss" />
                    <span>{contato.email}</span>
                </p>
            )}
        </div>
    );
};

const BotoesAcaoImovel = ({ imovel }) => {
    if (imovel.ativo === false) {
        return (
            <div className="mb-3 block w-full rounded-lg border border-[#e6d4a8] bg-[#f7eedb] py-3 text-center text-sm font-bold text-[#774708]">
                Imóvel retirado do ar pelo anunciante
            </div>
        );
    }

    const linkPrincipal = imovel.link || '';
    const ehLinkWhatsapp = linkPrincipal.includes('wa.me/');
    const linkWhatsappExtra =
        !ehLinkWhatsapp && imovel.contato_corretor?.whatsapp
            ? montarLinkWhatsappDireto(imovel.contato_corretor.whatsapp, imovel)
            : '';

    return (
        <div className="mb-3 space-y-2.5">
            {linkPrincipal && !linkPrincipal.startsWith('#') && (
                <a
                    href={construirLinkRastreado(linkPrincipal)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => registrarCliqueLead(imovel.id_unico, 'detalhes')}
                    className="flex min-h-12 w-full items-center justify-center rounded-lg bg-forest px-4 text-center text-sm font-bold text-white transition-colors hover:bg-forest-hover"
                >
                    {ehLinkWhatsapp
                        ? `Falar no WhatsApp com ${imovel.imobiliaria}`
                        : `Ver no site da ${imovel.imobiliaria}`}
                </a>
            )}

            {linkWhatsappExtra && (
                <a
                    href={linkWhatsappExtra}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => registrarCliqueLead(imovel.id_unico, 'whatsapp')}
                    className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-[#d6dec8] bg-sage text-sm font-bold text-forest transition-colors hover:bg-lime"
                >
                    <Phone size={16} />
                    <span>Chamar no WhatsApp</span>
                </a>
            )}
        </div>
    );
};

export default DetalhesImovel;