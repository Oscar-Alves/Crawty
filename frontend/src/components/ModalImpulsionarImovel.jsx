import { useState } from 'react';
import {
    Sparkles,
    X,
    Check,
    Flame,
    TrendingUp,
    ShieldAlert,
} from 'lucide-react';

const PLANOS_IMPULSIONAMENTO = [
    {
        id: '7dias',
        dias: 7,
        nome: '7 Dias (Bronze)',
        valor: 'R$ 19,90',
        beneficio: 'Ideal para giro rápido ou liquidação',
        popular: false,
    },
    {
        id: '15dias',
        dias: 15,
        nome: '15 Dias (Prata)',
        valor: 'R$ 34,90',
        beneficio: 'Mais escolhido: equilíbrio perfeito de exposição',
        popular: true,
    },
    {
        id: '30dias',
        dias: 30,
        nome: '30 Dias (Ouro)',
        valor: 'R$ 59,90',
        beneficio: 'Máximo alcance: 1 mês com prioridade no topo',
        popular: false,
    },
];

const formatarData = (dataIso) => {
    if (!dataIso) return '';
    try {
        return new Date(dataIso).toLocaleDateString('pt-BR', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    } catch {
        return '';
    }
};

const ModalImpulsionarImovel = ({
    imovel,
    onClose,
    onConfirmarImpulsionamento,
    onCancelarImpulsionamento,
    carregando,
}) => {
    const [planoSelecionado, setPlanoSelecionado] = useState('15dias');
    const [erro, setErro] = useState('');

    if (!imovel) return null;

    const ehDestaqueAtivo = Boolean(imovel.destaque);
    const planoAtual = PLANOS_IMPULSIONAMENTO.find((p) => p.id === planoSelecionado) || PLANOS_IMPULSIONAMENTO[1];

    const handleSubmit = async (e) => {
        e.preventDefault();
        setErro('');
        try {
            await onConfirmarImpulsionamento(imovel.id_unico, {
                dias: planoAtual.dias,
                plano: planoAtual.id,
            });
            onClose();
        } catch (error) {
            setErro(error.message || 'Falha ao ativar impulsionamento.');
        }
    };

    const handleCancelar = async () => {
        setErro('');
        try {
            await onCancelarImpulsionamento(imovel.id_unico);
            onClose();
        } catch (error) {
            setErro(error.message || 'Falha ao cancelar impulsionamento.');
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-ink/60 p-3 backdrop-blur-sm sm:p-4">
            <div className="my-6 w-full max-w-lg overflow-hidden rounded-xl border border-line bg-white shadow-2xl">
                <div className="relative bg-forest p-6 text-white">
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Fechar"
                        className="absolute right-4 top-4 rounded-lg p-2 text-white/80 transition-colors hover:bg-white/10 hover:text-white"
                    >
                        <X size={18} />
                    </button>
                    <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-lime text-forest">
                            <Sparkles size={22} />
                        </div>
                        <div>
                            <span className="text-[11px] font-bold uppercase tracking-[.12em] text-lime">
                                Vitrine premium
                            </span>
                            <h2 className="font-display text-2xl">Impulsionar imóvel</h2>
                        </div>
                    </div>
                </div>

                <div className="space-y-5 p-6">
                    <div className="rounded-lg border border-line bg-paper p-3.5">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-muted">
                            Imóvel selecionado
                        </p>
                        <h3 className="mt-0.5 truncate text-sm font-bold text-ink">
                            {imovel.titulo}
                        </h3>
                        <p className="text-xs text-muted">
                            Cód. {imovel.codigo_original} · {imovel.bairro}, {imovel.cidade}
                        </p>
                    </div>

                    {ehDestaqueAtivo && (
                        <div className="flex items-start gap-3 rounded-lg border border-[#d6dec8] bg-sage p-4">
                            <Sparkles size={19} className="mt-0.5 shrink-0 text-forest" />
                            <div className="flex-1 text-xs text-ink">
                                <p className="font-bold">Este imóvel já está em Destaque!</p>
                                <p className="mt-0.5 text-muted">
                                    Vigente até: <strong className="text-ink">{formatarData(imovel.destaque_ate) || 'Ativo'}</strong>.
                                    Você pode estender o prazo selecionando um novo plano abaixo ou cancelar o destaque.
                                </p>
                            </div>
                        </div>
                    )}

                    {erro && (
                        <div className="flex items-center gap-2 rounded-lg border border-[#e6d4a8] bg-[#f7eedb] p-3.5 text-xs text-[#774708]">
                            <ShieldAlert size={16} className="shrink-0" />
                            <span>{erro}</span>
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div>
                            <span className="mb-2 block text-xs font-bold uppercase tracking-wider text-muted">
                                Escolha o período de impulsionamento:
                            </span>
                            <div className="grid grid-cols-1 gap-2">
                                {PLANOS_IMPULSIONAMENTO.map((plano) => {
                                    const selecionado = planoSelecionado === plano.id;
                                    return (
                                        <button
                                            key={plano.id}
                                            type="button"
                                            onClick={() => setPlanoSelecionado(plano.id)}
                                            className={`flex w-full items-center justify-between gap-3 rounded-lg border p-3.5 text-left transition-colors ${
                                                selecionado
                                                    ? 'border-forest bg-sage'
                                                    : 'border-line bg-white hover:bg-paper'
                                            }`}
                                        >
                                            <div className="flex items-center gap-3">
                                                <div
                                                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                                                        selecionado
                                                            ? 'border-forest bg-forest text-lime'
                                                            : 'border-line'
                                                    }`}
                                                >
                                                    {selecionado && <Check size={12} />}
                                                </div>
                                                <div>
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-sm font-bold text-ink">
                                                            {plano.nome}
                                                        </span>
                                                        {plano.popular && (
                                                            <span className="rounded bg-lime px-2 py-0.5 text-[10px] font-bold text-forest">
                                                                Popular
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className="mt-0.5 text-xs text-muted">
                                                        {plano.beneficio}
                                                    </p>
                                                </div>
                                            </div>
                                            <div className="shrink-0 text-right">
                                                <span className="text-sm font-bold text-forest">
                                                    {plano.valor}
                                                </span>
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="space-y-2 rounded-lg border border-line bg-paper p-3.5">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-muted">
                                Benefícios garantidos:
                            </p>
                            <ul className="space-y-1.5 text-xs text-muted">
                                <li className="flex items-center gap-2">
                                    <TrendingUp size={14} className="shrink-0 text-forest" />
                                    <span><strong className="text-ink">Topo dos resultados:</strong> Exibição prioritária na busca por relevância.</span>
                                </li>
                                <li className="flex items-center gap-2">
                                    <Sparkles size={14} className="shrink-0 text-forest" />
                                    <span><strong className="text-ink">Selo Destaque:</strong> Identificação visual nos cards e detalhes do imóvel.</span>
                                </li>
                                <li className="flex items-center gap-2">
                                    <Flame size={14} className="shrink-0 text-forest" />
                                    <span><strong className="text-ink">Prioridade no Modo Match:</strong> Aparece primeiro na fila dos usuários.</span>
                                </li>
                            </ul>
                        </div>

                        <div className="flex flex-col items-stretch justify-between gap-2.5 pt-2 sm:flex-row sm:items-center">
                            {ehDestaqueAtivo ? (
                                <button
                                    type="button"
                                    onClick={handleCancelar}
                                    disabled={carregando}
                                    className="min-h-11 rounded-lg border border-[#e6d4a8] bg-[#f7eedb] px-4 text-center text-xs font-bold text-[#774708] transition-colors hover:bg-[#efe0c0] disabled:opacity-50"
                                >
                                    Cancelar destaque
                                </button>
                            ) : (
                                <button
                                    type="button"
                                    onClick={onClose}
                                    className="min-h-11 rounded-lg border border-line bg-white px-4 text-center text-sm font-bold text-ink transition-colors hover:bg-sage"
                                >
                                    Voltar
                                </button>
                            )}

                            <button
                                type="submit"
                                disabled={carregando}
                                className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-forest px-5 text-sm font-bold text-white transition-colors hover:bg-forest-hover disabled:opacity-50"
                            >
                                <Sparkles size={16} />
                                <span>
                                    {(() => {
                                        if (carregando) return 'Ativando...';
                                        if (ehDestaqueAtivo) return `Renovar por ${planoAtual.dias} dias`;
                                        return `Ativar destaque (${planoAtual.valor})`;
                                    })()}
                                </span>
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default ModalImpulsionarImovel;

