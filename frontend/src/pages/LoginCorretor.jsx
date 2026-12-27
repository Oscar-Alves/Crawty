import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import {
    Building2,
    Lock,
    User,
    ArrowRight,
    BarChart3,
    Sparkles,
    ShieldCheck,
    AlertCircle,
} from 'lucide-react';
import { loginCorretorApi } from '../services/api';
import { salvarSessaoCorretor, estaAutenticadoCorretor } from '../utils/authCorretor';

const DESTINOS_PERMITIDOS = new Set(['/corretor', '/estatisticas']);

const LoginCorretor = () => {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const redirectParam = searchParams.get('redirect') || '/corretor';
    const destinoSeguro = DESTINOS_PERMITIDOS.has(redirectParam) ? redirectParam : '/corretor';

    const [usuario, setUsuario] = useState('');
    const [senha, setSenha] = useState('');
    const [carregando, setCarregando] = useState(false);
    const [erro, setErro] = useState('');

    useEffect(() => {
        if (estaAutenticadoCorretor()) {
            navigate(destinoSeguro, { replace: true });
        }
    }, [navigate, destinoSeguro]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setErro('');

        if (!usuario.trim() || !senha) {
            setErro('Preencha seu usuário e senha para continuar.');
            return;
        }

        setCarregando(true);
        try {
            const resposta = await loginCorretorApi(usuario.trim(), senha);
            salvarSessaoCorretor(resposta.access_token, resposta.corretor);
            navigate(destinoSeguro, { replace: true });
        } catch (error) {
            setErro(error.message || 'Credenciais inválidas. Verifique seu usuário e senha.');
        } finally {
            setCarregando(false);
        }
    };

    return (
        <main className="mx-auto max-w-6xl px-4 py-10 sm:px-8 sm:py-14">
            <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-line bg-white lg:grid-cols-12">
                {/* Coluna Esquerda: Apresentação Comercial B2B */}
                <div className="flex flex-col justify-between bg-forest p-6 text-white sm:p-10 lg:col-span-6">
                    <div>
                        <p className="mb-4 inline-flex items-center gap-2 text-sm font-bold uppercase tracking-[.12em] text-lime">
                            <ShieldCheck size={15} />
                            <span>Para profissionais da região</span>
                        </p>

                        <h1 className="font-display text-4xl leading-[1.06] tracking-[-.04em] md:text-5xl">
                            Área do corretor
                        </h1>
                        <p className="mt-4 leading-relaxed text-[#e0e9dd]">
                            Gerencie sua carteira de imóveis diretamente no MatchLar, receba leads no seu WhatsApp e tome decisões baseadas nos dados reais do mercado regional.
                        </p>

                        <ul className="mt-7 grid gap-4 text-[#e0e9dd]">
                            <li className="flex items-start gap-3">
                                <Building2 size={18} className="mt-0.5 shrink-0 text-lime" />
                                <div>
                                    <span className="block font-bold text-white">
                                        Publique sem precisar de site próprio
                                    </span>
                                    <span className="text-sm text-[#e0e9dd]/85">
                                        Ideal para corretores autônomos e imobiliárias: cadastre imóveis, edite preços e receba contatos diretos.
                                    </span>
                                </div>
                            </li>

                            <li className="flex items-start gap-3">
                                <BarChart3 size={18} className="mt-0.5 shrink-0 text-lime" />
                                <div>
                                    <span className="block font-bold text-white">
                                        Entenda o mercado da sua cidade
                                    </span>
                                    <span className="text-sm text-[#e0e9dd]/85">
                                        Acesso ao painel de valorização por bairro, preço médio do m², liquidez e estoque da região.
                                    </span>
                                </div>
                            </li>

                            <li className="flex items-start gap-3">
                                <Sparkles size={18} className="mt-0.5 shrink-0 text-lime" />
                                <div>
                                    <span className="block font-bold text-white">
                                        Dê destaque aos seus anúncios
                                    </span>
                                    <span className="text-sm text-[#e0e9dd]/85">
                                        Posicione suas melhores oportunidades no topo das buscas e nas recomendações relevantes.
                                    </span>
                                </div>
                            </li>
                        </ul>
                    </div>

                    <div className="mt-8 border-t border-white/15 pt-5">
                        <p className="text-xs font-bold text-lime">
                            Ainda não possui credenciais de parceiro?
                        </p>
                        <p className="mt-1 text-xs text-[#e0e9dd]/85">
                            O acesso é liberado mediante credenciamento comercial. Entre em contato com a administração do MatchLar para contratar seu plano.
                        </p>
                    </div>
                </div>

                {/* Coluna Direita: Formulário de Login */}
                <div className="flex flex-col justify-center p-6 sm:p-10 lg:col-span-6">
                    <div className="mx-auto w-full max-w-sm">
                        <h2 className="font-display text-3xl text-ink">
                            Acessar o painel
                        </h2>
                        <p className="mt-2 text-sm text-muted">
                            Informe o usuário e a senha fornecidos no seu credenciamento.
                        </p>

                        {erro && (
                            <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-[#e6d4a8] bg-[#f7eedb] p-3.5 text-sm text-[#774708]">
                                <AlertCircle size={18} className="mt-0.5 shrink-0" />
                                <span>{erro}</span>
                            </div>
                        )}

                        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                            <div>
                                <label
                                    htmlFor="corretor-input-usuario"
                                    className="mb-1.5 block text-sm font-bold text-ink"
                                >
                                    Usuário
                                </label>
                                <div className="relative">
                                    <User
                                        size={17}
                                        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
                                    />
                                    <input
                                        id="corretor-input-usuario"
                                        type="text"
                                        autoComplete="username"
                                        placeholder="ex: joao.corretor"
                                        value={usuario}
                                        onChange={(e) => setUsuario(e.target.value)}
                                        className="min-h-11 w-full rounded-lg border border-line bg-white pl-10 pr-4 text-sm text-ink outline-none focus:border-forest"
                                    />
                                </div>
                            </div>

                            <div>
                                <label
                                    htmlFor="corretor-input-senha"
                                    className="mb-1.5 block text-sm font-bold text-ink"
                                >
                                    Senha
                                </label>
                                <div className="relative">
                                    <Lock
                                        size={17}
                                        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
                                    />
                                    <input
                                        id="corretor-input-senha"
                                        type="password"
                                        autoComplete="current-password"
                                        placeholder="••••••••"
                                        value={senha}
                                        onChange={(e) => setSenha(e.target.value)}
                                        className="min-h-11 w-full rounded-lg border border-line bg-white pl-10 pr-4 text-sm text-ink outline-none focus:border-forest"
                                    />
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={carregando}
                                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-forest px-5 text-sm font-bold text-white transition-colors hover:bg-forest-hover disabled:opacity-60"
                            >
                                <span>{carregando ? 'Autenticando...' : 'Entrar no Painel do Corretor'}</span>
                                {!carregando && <ArrowRight size={17} />}
                            </button>
                        </form>

                        <div className="mt-7 border-t border-line pt-5 text-center">
                            <Link
                                to="/"
                                className="text-sm font-bold text-forest hover:underline"
                            >
                                ← Voltar para a busca pública de imóveis
                            </Link>
                        </div>
                    </div>
                </div>
            </div>
        </main>
    );
};

export default LoginCorretor;

