import { useState, useEffect, useMemo } from 'react';
import {
    X,
    Plus,
    Trash2,
    Save,
    Image as ImageIcon,
    MapPin,
    Home,
    Phone,
    AlertCircle,
} from 'lucide-react';
import { getFiltros } from '../services/api';
import {
    obterEstadosDisponiveis,
    obterNomeEstado,
    obterCidadesDoEstado,
    obterBairrosDoEscopo,
    inferirEstadoPelaCidade,
} from '../utils/estados';

const TIPOS_IMOVEL = ['Casa', 'Apartamento', 'Terreno', 'Comercial', 'Rural', 'Kitnet'];

const SUBTIPOS_SUGERIDOS = [
    'Padrão',
    'Sobrado',
    'Cobertura',
    'Duplex',
    'Triplex',
    'Gemina',
    'Condomínio Fechado',
    'Lote',
    'Chácara',
    'Sítio',
    'Fazenda',
    'Loja',
    'Sala',
    'Galpão',
    'Prédio',
    'Loft',
];

const criarEstadoInicialFormulario = (imovel, corretor) => {
    if (!imovel) {
        return {
            codigo_original: '',
            titulo: '',
            descricao: '',
            modalidade: 'VENDA',
            tipo: 'Casa',
            subtipo: 'Padrão',
            preco: '',
            estado: 'MG',
            cidade: 'São João del Rei',
            bairro: '',
            logradouro: '',
            numero: '',
            quartos: 0,
            suites: 0,
            banheiros: 0,
            vagas: 0,
            salas: 0,
            area_util: '',
            area_total: '',
            atributos: '',
            fotos: [],
            link_externo: '',
            whatsapp_contato: corretor?.whatsapp || '',
            telefone_contato: corretor?.telefone || '',
            ativo: true,
        };
    }

    const linkAtual = imovel.link || '';
    const ehLinkExterno =
        linkAtual.startsWith('http') && !linkAtual.includes('wa.me/');

    return {
        codigo_original: imovel.codigo_original || '',
        titulo: imovel.titulo || '',
        descricao: imovel.descricao || '',
        modalidade: imovel.modalidade || 'VENDA',
        tipo: imovel.tipo || 'Casa',
        subtipo: imovel.extras?.subtipo || 'Padrão',
        preco: imovel.preco ?? '',
        estado: imovel.estado || imovel.extras?.estado || '',
        cidade: imovel.cidade || '',
        bairro: imovel.bairro || '',
        logradouro: imovel.extras?.logradouro || '',
        numero: imovel.extras?.numero || '',
        quartos: imovel.quartos ?? 0,
        suites: imovel.extras?.suites ?? 0,
        banheiros: imovel.banheiros ?? 0,
        vagas: imovel.vagas ?? 0,
        salas: imovel.extras?.salas ?? 0,
        area_util: imovel.area_util || '',
        area_total: imovel.area_total || '',
        atributos: imovel.extras?.atributos || '',
        fotos: Array.isArray(imovel.fotos) ? [...imovel.fotos] : [],
        link_externo: ehLinkExterno ? linkAtual : '',
        whatsapp_contato: imovel.contato_corretor?.whatsapp || corretor?.whatsapp || '',
        telefone_contato: imovel.contato_corretor?.telefone || corretor?.telefone || '',
        ativo: imovel.ativo !== false,
    };
};

const SecaoGaleriaFotosForm = ({ fotos, onAdicionarUrls, onRemoverFoto }) => {
    const [novaUrl, setNovaUrl] = useState('');

    const handleInserir = () => {
        if (!novaUrl.trim()) return;
        const partes = novaUrl
            .split(/[\n,]+/)
            .map((u) => u.trim())
            .filter((u) => u.startsWith('http://') || u.startsWith('https://'));
        if (partes.length > 0) {
            onAdicionarUrls(partes);
            setNovaUrl('');
        }
    };

    return (
        <div className="border-t border-line pt-4">
            <label
                htmlFor="modal-imovel-nova-foto"
                className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-ink"
            >
                <ImageIcon size={15} className="text-forest" />
                <span>Fotos do Imóvel ({fotos.length})</span>
            </label>

            <div className="flex gap-2">
                <input
                    id="modal-imovel-nova-foto"
                    type="url"
                    placeholder="Cole a URL da imagem (https://...) e clique em Adicionar"
                    value={novaUrl}
                    onChange={(e) => setNovaUrl(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                            e.preventDefault();
                            handleInserir();
                        }
                    }}
                    className="min-h-11 flex-1 rounded-lg border border-line bg-white px-3.5 text-sm text-ink focus:border-forest focus:outline-none"
                />
                <button
                    type="button"
                    onClick={handleInserir}
                    className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg border border-[#d6dec8] bg-sage px-4 text-xs font-bold text-forest transition-colors hover:bg-lime sm:text-sm"
                >
                    <Plus size={16} />
                    <span>Adicionar</span>
                </button>
            </div>

            {fotos.length > 0 && (
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {fotos.map((url) => (
                        <div
                            key={url}
                            className="group relative h-24 overflow-hidden rounded-lg border border-line bg-sage"
                        >
                            <img
                                src={url}
                                alt="Preview do imóvel"
                                className="h-full w-full object-cover"
                            />
                            <button
                                type="button"
                                onClick={() => onRemoverFoto(url)}
                                title="Remover foto"
                                className="absolute right-1.5 top-1.5 rounded-md bg-ink/75 p-1.5 text-white transition-colors hover:bg-[#774708]"
                            >
                                <Trash2 size={13} />
                            </button>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

const ModalImovelCorretor = ({
    aberto,
    imovelEdicao,
    corretor,
    salvando,
    onFechar,
    onSalvar,
}) => {
    const [form, setForm] = useState(() => criarEstadoInicialFormulario(imovelEdicao, corretor));
    const [erroValidacao, setErroValidacao] = useState('');
    const [opcoesLoc, setOpcoesLoc] = useState({
        estados: [],
        cidades_por_estado: {},
        cidades: [],
        bairros: [],
        bairros_por_cidade: {},
    });
    const [carregandoLoc, setCarregandoLoc] = useState(false);

    useEffect(() => {
        if (!aberto) return undefined;
        let ativo = true;
        setForm(criarEstadoInicialFormulario(imovelEdicao, corretor));
        setErroValidacao('');
        setCarregandoLoc(true);

        getFiltros('ativos')
            .then((res) => {
                if (!ativo || !res) return;
                setOpcoesLoc(res);
                setForm((prev) => {
                    const estadosDisp = obterEstadosDisponiveis(res);
                    let uf = prev.estado || inferirEstadoPelaCidade(res, prev.cidade) || 'MG';
                    if (!estadosDisp.includes(uf)) {
                        uf = estadosDisp[0] || '';
                    }
                    const cidadesDisp = obterCidadesDoEstado(res, uf);
                    let cidade = prev.cidade;
                    if (!cidade || !cidadesDisp.includes(cidade)) {
                        cidade = !imovelEdicao && cidadesDisp.includes('São João del Rei')
                            ? 'São João del Rei'
                            : '';
                    }
                    const bairrosDisp = obterBairrosDoEscopo(res, uf, cidade);
                    const bairro = prev.bairro && bairrosDisp.includes(prev.bairro) ? prev.bairro : '';
                    return { ...prev, estado: uf, cidade, bairro };
                });
            })
            .catch(() => {})
            .finally(() => {
                if (ativo) setCarregandoLoc(false);
            });

        return () => {
            ativo = false;
        };
    }, [aberto, imovelEdicao, corretor]);

    const estadosDisponiveis = useMemo(
        () => obterEstadosDisponiveis(opcoesLoc),
        [opcoesLoc]
    );

    const cidadesDisponiveis = useMemo(
        () => obterCidadesDoEstado(opcoesLoc, form.estado),
        [opcoesLoc, form.estado]
    );

    const bairrosDisponiveis = useMemo(
        () => (form.cidade ? obterBairrosDoEscopo(opcoesLoc, form.estado, form.cidade) : []),
        [opcoesLoc, form.estado, form.cidade]
    );

    if (!aberto) return null;

    const atualizarCampo = (campo, valor) => {
        setForm((prev) => ({ ...prev, [campo]: valor }));
    };

    const handleChangeEstado = (novoEstado) => {
        const cidadesUf = obterCidadesDoEstado(opcoesLoc, novoEstado);
        setForm((prev) => ({
            ...prev,
            estado: novoEstado,
            cidade: cidadesUf.includes(prev.cidade) ? prev.cidade : (cidadesUf[0] || ''),
            bairro: '',
        }));
    };

    const handleChangeCidade = (novaCidade) => {
        setForm((prev) => ({
            ...prev,
            cidade: novaCidade,
            bairro: '',
        }));
    };

    const handleAdicionarFotos = (novasUrls) => {
        setForm((prev) => {
            const conjunto = new Set([...prev.fotos, ...novasUrls]);
            return { ...prev, fotos: Array.from(conjunto) };
        });
    };

    const handleRemoverFoto = (urlAlvo) => {
        setForm((prev) => ({
            ...prev,
            fotos: prev.fotos.filter((u) => u !== urlAlvo),
        }));
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        setErroValidacao('');

        if (!form.titulo.trim() || form.titulo.trim().length < 3) {
            setErroValidacao('Informe um título descritivo para o imóvel (mínimo 3 caracteres).');
            return;
        }
        if (form.preco === '' || Number(form.preco) <= 0) {
            setErroValidacao('Informe um valor válido maior que zero para o imóvel.');
            return;
        }
        if (!form.estado || !estadosDisponiveis.includes(form.estado)) {
            setErroValidacao('Selecione um estado (UF) válido na lista.');
            return;
        }
        if (!form.cidade || !cidadesDisponiveis.includes(form.cidade)) {
            setErroValidacao('Selecione uma cidade normalizada da lista.');
            return;
        }
        if (!form.bairro || !bairrosDisponiveis.includes(form.bairro)) {
            setErroValidacao('Selecione um bairro normalizado da lista.');
            return;
        }

        const payload = {
            ...form,
            preco: Number(form.preco),
            quartos: Number(form.quartos || 0),
            suites: Number(form.suites || 0),
            banheiros: Number(form.banheiros || 0),
            vagas: Number(form.vagas || 0),
            salas: Number(form.salas || 0),
            area_util: Number(form.area_util || 0),
            area_total: Number(form.area_total || 0),
        };

        onSalvar(payload);
    };

    const inputClass =
        'min-h-11 w-full rounded-lg border border-line bg-white px-3.5 py-2 text-sm text-ink focus:border-forest focus:outline-none';
    const labelClass = 'mb-1.5 block text-xs font-bold text-ink';

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-ink/60 p-3 backdrop-blur-sm sm:p-6">
            <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-line bg-white shadow-2xl">
                {/* Cabeçalho do Modal */}
                <div className="flex shrink-0 items-center justify-between bg-forest px-6 py-4 text-white">
                    <div>
                        <h2 className="font-display text-2xl">
                            {imovelEdicao ? 'Editar imóvel / alterar preço' : 'Cadastrar novo imóvel'}
                        </h2>
                        <p className="text-xs text-[#e0e9dd]">
                            {imovelEdicao
                                ? `Editando código ${imovelEdicao.codigo_original} · Alterações de preço geram histórico automático`
                                : 'Preencha os dados abaixo para publicar seu imóvel na vitrine e no Modo Match'}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onFechar}
                        aria-label="Fechar janela"
                        className="rounded-lg p-2 text-white/80 transition-colors hover:bg-white/10 hover:text-white"
                    >
                        <X size={20} />
                    </button>
                </div>

                {/* Corpo do Formulário */}
                <form onSubmit={handleSubmit} className="flex-1 space-y-6 overflow-y-auto p-6">
                    {erroValidacao && (
                        <div className="flex items-center gap-2 rounded-lg border border-[#e6d4a8] bg-[#f7eedb] p-3.5 text-xs font-bold text-[#774708] sm:text-sm">
                            <AlertCircle size={18} className="shrink-0" />
                            <span>{erroValidacao}</span>
                        </div>
                    )}

                    {/* 1. Dados Principais e Preço */}
                    <div>
                        <div className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-forest">
                            <Home size={15} />
                            <span>1. Informações principais &amp; valor</span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
                            <div className="sm:col-span-8">
                                <label htmlFor="modal-imovel-titulo" className={labelClass}>
                                    Título do Anúncio *
                                </label>
                                <input
                                    id="modal-imovel-titulo"
                                    type="text"
                                    placeholder="Ex: Casa linear com 3 quartos e área gourmet no Tejuco"
                                    value={form.titulo}
                                    onChange={(e) => atualizarCampo('titulo', e.target.value)}
                                    className={inputClass}
                                />
                            </div>

                            <div className="sm:col-span-4">
                                <label htmlFor="modal-imovel-codigo" className={labelClass}>
                                    Código Interno (Opcional)
                                </label>
                                <input
                                    id="modal-imovel-codigo"
                                    type="text"
                                    placeholder="Auto-gerado se vazio"
                                    value={form.codigo_original}
                                    disabled={Boolean(imovelEdicao)}
                                    onChange={(e) => atualizarCampo('codigo_original', e.target.value)}
                                    className={`${inputClass} disabled:opacity-60`}
                                />
                            </div>

                            <div className="sm:col-span-3">
                                <label htmlFor="modal-imovel-modalidade" className={labelClass}>
                                    Finalidade *
                                </label>
                                <select
                                    id="modal-imovel-modalidade"
                                    value={form.modalidade}
                                    onChange={(e) => atualizarCampo('modalidade', e.target.value)}
                                    className={inputClass}
                                >
                                    <option value="VENDA">Venda</option>
                                    <option value="ALUGUEL">Aluguel</option>
                                </select>
                            </div>

                            <div className="sm:col-span-3">
                                <label htmlFor="modal-imovel-tipo" className={labelClass}>
                                    Tipo *
                                </label>
                                <select
                                    id="modal-imovel-tipo"
                                    value={form.tipo}
                                    onChange={(e) => atualizarCampo('tipo', e.target.value)}
                                    className={inputClass}
                                >
                                    {TIPOS_IMOVEL.map((t) => (
                                        <option key={t} value={t}>
                                            {t}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="sm:col-span-3">
                                <label htmlFor="modal-imovel-subtipo" className={labelClass}>
                                    Subtipo
                                </label>
                                <select
                                    id="modal-imovel-subtipo"
                                    value={form.subtipo}
                                    onChange={(e) => atualizarCampo('subtipo', e.target.value)}
                                    className={inputClass}
                                >
                                    {SUBTIPOS_SUGERIDOS.map((st) => (
                                        <option key={st} value={st}>
                                            {st}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="sm:col-span-3">
                                <label htmlFor="modal-imovel-preco" className={labelClass}>
                                    Valor (R$) *
                                </label>
                                <input
                                    id="modal-imovel-preco"
                                    type="number"
                                    min="0"
                                    step="100"
                                    placeholder="Ex: 450000"
                                    value={form.preco}
                                    onChange={(e) => atualizarCampo('preco', e.target.value)}
                                    className={`${inputClass} font-bold text-forest`}
                                />
                            </div>
                        </div>
                    </div>

                    {/* 2. Localização */}
                    <div className="border-t border-line pt-4">
                        <div className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-forest">
                            <MapPin size={15} />
                            <span>2. Localização</span>
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
                            <div className="sm:col-span-3">
                                <label htmlFor="modal-imovel-estado" className={labelClass}>
                                    Estado (UF) *
                                </label>
                                <select
                                    id="modal-imovel-estado"
                                    value={form.estado}
                                    disabled={carregandoLoc}
                                    onChange={(e) => handleChangeEstado(e.target.value)}
                                    className={`${inputClass} disabled:opacity-60`}
                                >
                                    <option value="">
                                        {carregandoLoc ? 'Carregando...' : 'Selecione o estado'}
                                    </option>
                                    {estadosDisponiveis.map((uf) => (
                                        <option key={uf} value={uf}>
                                            {obterNomeEstado(uf)} ({uf})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="sm:col-span-4">
                                <label htmlFor="modal-imovel-cidade" className={labelClass}>
                                    Cidade *
                                </label>
                                <select
                                    id="modal-imovel-cidade"
                                    value={form.cidade}
                                    disabled={carregandoLoc || !form.estado}
                                    onChange={(e) => handleChangeCidade(e.target.value)}
                                    className={`${inputClass} disabled:opacity-60`}
                                >
                                    <option value="">
                                        {carregandoLoc
                                            ? 'Carregando...'
                                            : form.estado
                                                ? 'Selecione a cidade'
                                                : 'Escolha o estado primeiro'}
                                    </option>
                                    {cidadesDisponiveis.map((c) => (
                                        <option key={c} value={c}>
                                            {c}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="sm:col-span-5">
                                <label htmlFor="modal-imovel-bairro" className={labelClass}>
                                    Bairro *
                                </label>
                                <select
                                    id="modal-imovel-bairro"
                                    value={form.bairro}
                                    disabled={carregandoLoc || !form.cidade}
                                    onChange={(e) => atualizarCampo('bairro', e.target.value)}
                                    className={`${inputClass} disabled:opacity-60`}
                                >
                                    <option value="">
                                        {carregandoLoc
                                            ? 'Carregando...'
                                            : form.cidade
                                                ? 'Selecione o bairro normalizado'
                                                : 'Escolha a cidade primeiro'}
                                    </option>
                                    {bairrosDisponiveis.map((b) => (
                                        <option key={b} value={b}>
                                            {b}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="sm:col-span-12">
                                <label htmlFor="modal-imovel-logradouro" className={labelClass}>
                                    Rua / Logradouro (Opcional)
                                </label>
                                <input
                                    id="modal-imovel-logradouro"
                                    type="text"
                                    placeholder="Ex: Av. Leite de Castro"
                                    value={form.logradouro}
                                    onChange={(e) => atualizarCampo('logradouro', e.target.value)}
                                    className={inputClass}
                                />
                            </div>
                        </div>
                        <p className="mt-2 text-xs text-muted">
                            Para manter a base limpa e padronizada, estado, cidade e bairro devem ser selecionados a partir da lista normalizada.
                        </p>
                    </div>

                    {/* 3. Cômodos, Áreas e Descrição */}
                    <div className="space-y-4 border-t border-line pt-4">
                        <div className="grid grid-cols-2 sm:grid-cols-7 gap-3">
                            <div>
                                <label htmlFor="modal-imovel-quartos" className={labelClass}>
                                    Quartos
                                </label>
                                <input
                                    id="modal-imovel-quartos"
                                    type="number"
                                    min="0"
                                    value={form.quartos}
                                    onChange={(e) => atualizarCampo('quartos', e.target.value)}
                                    className={inputClass}
                                />
                            </div>

                            <div>
                                <label htmlFor="modal-imovel-suites" className={labelClass}>
                                    Suítes
                                </label>
                                <input
                                    id="modal-imovel-suites"
                                    type="number"
                                    min="0"
                                    value={form.suites}
                                    onChange={(e) => atualizarCampo('suites', e.target.value)}
                                    className={inputClass}
                                />
                            </div>

                            <div>
                                <label htmlFor="modal-imovel-banheiros" className={labelClass}>
                                    Banheiros
                                </label>
                                <input
                                    id="modal-imovel-banheiros"
                                    type="number"
                                    min="0"
                                    value={form.banheiros}
                                    onChange={(e) => atualizarCampo('banheiros', e.target.value)}
                                    className={inputClass}
                                />
                            </div>

                            <div>
                                <label htmlFor="modal-imovel-vagas" className={labelClass}>
                                    Vagas
                                </label>
                                <input
                                    id="modal-imovel-vagas"
                                    type="number"
                                    min="0"
                                    value={form.vagas}
                                    onChange={(e) => atualizarCampo('vagas', e.target.value)}
                                    className={inputClass}
                                />
                            </div>

                            <div>
                                <label htmlFor="modal-imovel-salas" className={labelClass}>
                                    Salas
                                </label>
                                <input
                                    id="modal-imovel-salas"
                                    type="number"
                                    min="0"
                                    value={form.salas}
                                    onChange={(e) => atualizarCampo('salas', e.target.value)}
                                    className={inputClass}
                                />
                            </div>

                            <div>
                                <label htmlFor="modal-imovel-area-util" className={labelClass}>
                                    Área Útil (m²)
                                </label>
                                <input
                                    id="modal-imovel-area-util"
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={form.area_util}
                                    onChange={(e) => atualizarCampo('area_util', e.target.value)}
                                    className={inputClass}
                                />
                            </div>

                            <div>
                                <label htmlFor="modal-imovel-area-total" className={labelClass}>
                                    Área Total (m²)
                                </label>
                                <input
                                    id="modal-imovel-area-total"
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={form.area_total}
                                    onChange={(e) => atualizarCampo('area_total', e.target.value)}
                                    className={inputClass}
                                />
                            </div>
                        </div>

                        <div>
                            <label htmlFor="modal-imovel-atributos" className={labelClass}>
                                Diferenciais (separados por vírgula)
                            </label>
                            <input
                                id="modal-imovel-atributos"
                                type="text"
                                placeholder="Ex: Piscina, Churrasqueira, Móveis Planejados, Sol da manhã"
                                value={form.atributos}
                                onChange={(e) => atualizarCampo('atributos', e.target.value)}
                                className={inputClass}
                            />
                        </div>

                        <div>
                            <label htmlFor="modal-imovel-descricao" className={labelClass}>
                                Descrição Detalhada do Imóvel
                            </label>
                            <textarea
                                id="modal-imovel-descricao"
                                rows={3}
                                placeholder="Descreva os detalhes do imóvel, condições de financiamento, proximidade do comércio..."
                                value={form.descricao}
                                onChange={(e) => atualizarCampo('descricao', e.target.value)}
                                className={inputClass}
                            />
                        </div>
                    </div>

                    {/* 4. Galeria de Fotos */}
                    <SecaoGaleriaFotosForm
                        fotos={form.fotos}
                        onAdicionarUrls={handleAdicionarFotos}
                        onRemoverFoto={handleRemoverFoto}
                    />

                    {/* 5. Contato Direto & Redirecionamento */}
                    <div className="border-t border-line pt-4">
                        <div className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-forest">
                            <Phone size={15} />
                            <span>5. Contato direto do corretor</span>
                        </div>
                        <p className="mb-3 text-xs text-muted">
                            Se você não tiver site próprio, deixe o Link Externo em branco: o botão do imóvel abrirá diretamente uma conversa no seu WhatsApp!
                        </p>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div>
                                <label htmlFor="modal-imovel-whatsapp" className={labelClass}>
                                    WhatsApp de Atendimento
                                </label>
                                <input
                                    id="modal-imovel-whatsapp"
                                    type="text"
                                    placeholder="(32) 99999-9999"
                                    value={form.whatsapp_contato}
                                    onChange={(e) => atualizarCampo('whatsapp_contato', e.target.value)}
                                    className={inputClass}
                                />
                            </div>

                            <div>
                                <label htmlFor="modal-imovel-telefone" className={labelClass}>
                                    Telefone Secundário
                                </label>
                                <input
                                    id="modal-imovel-telefone"
                                    type="text"
                                    placeholder="(32) 3371-0000"
                                    value={form.telefone_contato}
                                    onChange={(e) => atualizarCampo('telefone_contato', e.target.value)}
                                    className={inputClass}
                                />
                            </div>

                            <div>
                                <label htmlFor="modal-imovel-link" className={labelClass}>
                                    Link Externo (Opcional)
                                </label>
                                <input
                                    id="modal-imovel-link"
                                    type="url"
                                    placeholder="https://seusite.com/imovel..."
                                    value={form.link_externo}
                                    onChange={(e) => atualizarCampo('link_externo', e.target.value)}
                                    className={inputClass}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Rodapé do Modal */}
                    <div className="flex items-center justify-end gap-3 border-t border-line pt-4">
                        <button
                            type="button"
                            onClick={onFechar}
                            className="min-h-11 rounded-lg border border-line bg-white px-5 text-sm font-bold text-ink transition-colors hover:bg-sage"
                        >
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            disabled={salvando}
                            className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-forest px-6 text-sm font-bold text-white transition-colors hover:bg-forest-hover disabled:opacity-60"
                        >
                            <Save size={16} />
                            <span>
                                {salvando && 'Salvando...'}
                                {!salvando && (imovelEdicao ? 'Salvar alterações' : 'Publicar imóvel')}
                            </span>
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default ModalImovelCorretor;
