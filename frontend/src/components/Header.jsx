import { useState, useEffect } from 'react';
import { Home, BarChart3, Search, Heart, User, Activity, Menu, X, ArrowUpRight } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { lerIdsMatchesCookie } from '../utils/cookiesMatch';
import { estaAutenticadoCorretor } from '../utils/authCorretor';

const Header = () => {
    const location = useLocation();
    const isEstatisticas = location.pathname.startsWith('/estatisticas');
    const isMonitoramento = location.pathname.startsWith('/monitoramento');
    const isMatch = location.pathname.startsWith('/match');
    const isCorretor = location.pathname.startsWith('/corretor');
    const isBusca = location.pathname === '/' || location.pathname.startsWith('/imovel');

    const [totalMatches, setTotalMatches] = useState(() => lerIdsMatchesCookie().length);
    const [autenticadoCorretor, setAutenticadoCorretor] = useState(() => estaAutenticadoCorretor());
    const [menuAberto, setMenuAberto] = useState(false);

    useEffect(() => {
        const aoAtualizarMatches = (evento) => {
            const lista = evento?.detail;
            if (Array.isArray(lista)) {
                setTotalMatches(lista.length);
            } else {
                setTotalMatches(lerIdsMatchesCookie().length);
            }
        };

        const aoAtualizarAuth = () => {
            setAutenticadoCorretor(estaAutenticadoCorretor());
        };

        globalThis.addEventListener('crawty-matches-updated', aoAtualizarMatches);
        globalThis.addEventListener('crawty-auth-updated', aoAtualizarAuth);
        return () => {
            globalThis.removeEventListener('crawty-matches-updated', aoAtualizarMatches);
            globalThis.removeEventListener('crawty-auth-updated', aoAtualizarAuth);
        };
    }, []);

    const navBtnBase =
        'inline-flex min-h-11 items-center gap-2 rounded-lg px-3.5 text-sm font-bold transition-colors whitespace-nowrap';
    const navBtnAtivo = 'bg-sage text-forest';
    const navBtnInativo = 'text-muted hover:bg-sage hover:text-ink';
    const corretorPath = autenticadoCorretor ? '/corretor' : '/corretor/login';
    const corretorLabel = autenticadoCorretor ? 'Painel corretor' : 'Área do corretor';

    return (
        <header className="sticky top-0 z-30 w-full border-b border-line bg-paper">
            <div className="mx-auto flex min-h-[70px] max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-8 xl:px-12">
                <Link
                    to="/"
                    aria-label="MatchLar, início"
                    className="flex min-h-11 shrink-0 items-center gap-2.5 transition-opacity hover:opacity-85"
                >
                    <span className="grid size-9 place-items-center rounded-lg bg-forest text-lime">
                        <Home size={20} strokeWidth={1.8} />
                    </span>
                    <span className="font-display text-[26px] leading-none tracking-[-.06em] text-ink">
                        MatchLar<span className="text-olive">.</span>
                    </span>
                </Link>

                <nav aria-label="Navegação principal" className="hidden items-center gap-1 lg:flex">
                    <Link
                        to="/"
                        aria-current={isBusca ? 'page' : undefined}
                        className={`${navBtnBase} ${isBusca ? navBtnAtivo : navBtnInativo}`}
                    >
                        <Search size={16} strokeWidth={1.75} />
                        Buscar imóveis
                    </Link>

                    <Link
                        to="/match"
                        aria-current={isMatch ? 'page' : undefined}
                        className={`${navBtnBase} ${isMatch ? navBtnAtivo : navBtnInativo}`}
                    >
                        <Heart size={16} strokeWidth={1.75} fill={isMatch ? 'currentColor' : 'none'} />
                        Modo Match
                        {totalMatches > 0 && (
                            <span
                                className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold leading-none ${
                                    isMatch ? 'bg-forest text-lime' : 'bg-lime text-forest'
                                }`}
                            >
                                {totalMatches}
                            </span>
                        )}
                    </Link>

                    {autenticadoCorretor && (
                        <>
                            <Link
                                to="/estatisticas"
                                aria-current={isEstatisticas ? 'page' : undefined}
                                title="Mercado & Dados Estatísticos"
                                className={`${navBtnBase} ${isEstatisticas ? navBtnAtivo : navBtnInativo}`}
                            >
                                <BarChart3 size={16} strokeWidth={1.75} />
                                Mercado &amp; dados
                            </Link>

                            <Link
                                to="/monitoramento"
                                aria-current={isMonitoramento ? 'page' : undefined}
                                title="Saúde dos Crawlers"
                                className={`${navBtnBase} ${isMonitoramento ? navBtnAtivo : navBtnInativo}`}
                            >
                                <Activity size={16} strokeWidth={1.75} />
                                Monitoramento
                            </Link>
                        </>
                    )}
                </nav>

                <div className="flex shrink-0 items-center gap-2">
                    <Link
                        to="/match"
                        aria-current={isMatch ? 'page' : undefined}
                        className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-bold transition-colors lg:hidden ${
                            isMatch ? 'bg-forest text-white' : 'bg-sage text-forest hover:bg-lime'
                        }`}
                    >
                        <Heart size={15} strokeWidth={1.8} fill={isMatch ? 'currentColor' : 'none'} />
                        Match
                        {totalMatches > 0 && (
                            <span
                                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                                    isMatch ? 'bg-lime text-forest' : 'bg-forest text-lime'
                                }`}
                            >
                                {totalMatches}
                            </span>
                        )}
                    </Link>

                    <Link
                        to={corretorPath}
                        aria-current={isCorretor ? 'page' : undefined}
                        className={`hidden min-h-11 items-center gap-1.5 rounded-lg border px-4 text-sm font-bold transition-colors sm:inline-flex ${
                            isCorretor
                                ? 'border-forest bg-forest text-white hover:bg-forest-hover'
                                : 'border-line bg-white text-ink hover:bg-sage'
                        }`}
                    >
                        <User size={16} strokeWidth={1.75} />
                        {corretorLabel}
                        <ArrowUpRight size={14} strokeWidth={1.9} />
                    </Link>

                    <button
                        type="button"
                        onClick={() => setMenuAberto((prev) => !prev)}
                        aria-label={menuAberto ? 'Fechar menu' : 'Abrir menu'}
                        aria-expanded={menuAberto}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-white text-ink transition-colors hover:bg-sage lg:hidden"
                    >
                        {menuAberto ? <X size={19} /> : <Menu size={19} />}
                    </button>
                </div>
            </div>

            {menuAberto && (
                <nav
                    aria-label="Navegação móvel"
                    className="absolute left-0 right-0 top-full grid gap-1 border-b border-line bg-paper p-3 shadow-md lg:hidden"
                >
                    <Link
                        to="/"
                        onClick={() => setMenuAberto(false)}
                        aria-current={isBusca ? 'page' : undefined}
                        className={`${navBtnBase} justify-start ${isBusca ? navBtnAtivo : 'text-ink hover:bg-sage'}`}
                    >
                        <Search size={18} strokeWidth={1.75} />
                        Buscar imóveis
                    </Link>

                    <Link
                        to="/match"
                        onClick={() => setMenuAberto(false)}
                        aria-current={isMatch ? 'page' : undefined}
                        className={`${navBtnBase} justify-between ${isMatch ? navBtnAtivo : 'text-ink hover:bg-sage'}`}
                    >
                        <span className="inline-flex items-center gap-2">
                            <Heart size={18} strokeWidth={1.75} fill={isMatch ? 'currentColor' : 'none'} />
                            Modo Match
                        </span>
                        {totalMatches > 0 && (
                            <span className="rounded-full bg-lime px-2 py-0.5 text-xs font-bold text-forest">
                                {totalMatches}
                            </span>
                        )}
                    </Link>

                    {autenticadoCorretor && (
                        <>
                            <Link
                                to="/estatisticas"
                                onClick={() => setMenuAberto(false)}
                                aria-current={isEstatisticas ? 'page' : undefined}
                                className={`${navBtnBase} justify-start ${
                                    isEstatisticas ? navBtnAtivo : 'text-ink hover:bg-sage'
                                }`}
                            >
                                <BarChart3 size={18} strokeWidth={1.75} />
                                Mercado &amp; dados
                            </Link>

                            <Link
                                to="/monitoramento"
                                onClick={() => setMenuAberto(false)}
                                aria-current={isMonitoramento ? 'page' : undefined}
                                className={`${navBtnBase} justify-start ${
                                    isMonitoramento ? navBtnAtivo : 'text-ink hover:bg-sage'
                                }`}
                            >
                                <Activity size={18} strokeWidth={1.75} />
                                Monitoramento
                            </Link>
                        </>
                    )}

                    <Link
                        to={corretorPath}
                        onClick={() => setMenuAberto(false)}
                        aria-current={isCorretor ? 'page' : undefined}
                        className={`${navBtnBase} justify-start ${isCorretor ? navBtnAtivo : 'text-ink hover:bg-sage'}`}
                    >
                        <User size={18} strokeWidth={1.75} />
                        {corretorLabel}
                    </Link>
                </nav>
            )}
        </header>
    );
};

export default Header;