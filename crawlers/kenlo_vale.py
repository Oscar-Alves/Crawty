from crawlers.base_kenlo import BaseKenloCrawler


class GrotheLimaCrawler(BaseKenloCrawler):
    def __init__(self, max_pages: int = 0):
        super().__init__(
            site_url="https://www.grothelimaimoveis.com.br",
            imobiliaria_nome="Grothe e Lima Imóveis",
            prefixo_id="GrotheLima",
            max_pages=max_pages,
        )


class I9ValeCrawler(BaseKenloCrawler):
    def __init__(self, max_pages: int = 0):
        super().__init__(
            site_url="https://www.i9vale.com.br",
            imobiliaria_nome="i9vale Imobiliária",
            prefixo_id="I9Vale",
            max_pages=max_pages,
        )


class ImoveisAquariusCrawler(BaseKenloCrawler):
    def __init__(self, max_pages: int = 0):
        super().__init__(
            site_url="https://www.imoveisaquarius.com.br",
            imobiliaria_nome="Imóveis Aquarius",
            prefixo_id="Aquarius",
            max_pages=max_pages,
        )


class NovellisCrawler(BaseKenloCrawler):
    def __init__(self, max_pages: int = 0):
        super().__init__(
            site_url="https://www.novellis.com.br",
            imobiliaria_nome="Novellis Imóveis",
            prefixo_id="Novellis",
            max_pages=max_pages,
        )


class CorretoraNascimentoCrawler(BaseKenloCrawler):
    def __init__(self, max_pages: int = 0):
        super().__init__(
            site_url="https://www.corretoranascimento.com",
            imobiliaria_nome="Corretora Nascimento",
            prefixo_id="Nascimento",
            max_pages=max_pages,
        )


class UnikeCrawler(BaseKenloCrawler):
    def __init__(self, max_pages: int = 0):
        super().__init__(
            site_url="https://www.unikeimoveis.com.br",
            imobiliaria_nome="Unike Imóveis",
            prefixo_id="Unike",
            max_pages=max_pages,
        )


class UrbanovaCrawler(BaseKenloCrawler):
    def __init__(self, max_pages: int = 0):
        super().__init__(
            site_url="https://www.urbanovaimoveis.com.br",
            imobiliaria_nome="Urbanova Imóveis",
            prefixo_id="Urbanova",
            max_pages=max_pages,
        )


class I9SelectCrawler(BaseKenloCrawler):
    def __init__(self, max_pages: int = 0):
        super().__init__(
            site_url="https://www.i9select.sjc.br",
            imobiliaria_nome="i9 Select SJC",
            prefixo_id="I9Select",
            max_pages=max_pages,
        )


class SilverioCrawler(BaseKenloCrawler):
    def __init__(self, max_pages: int = 0):
        super().__init__(
            site_url="https://www.silverioimobiliaria.com.br",
            imobiliaria_nome="Silvério Imobiliária",
            prefixo_id="Silverio",
            max_pages=max_pages,
        )


class EthosCrawler(BaseKenloCrawler):
    def __init__(self, max_pages: int = 0):
        super().__init__(
            site_url="https://www.ethosimobiliaria.com.br",
            imobiliaria_nome="Ethos Imobiliária",
            prefixo_id="Ethos",
            max_pages=max_pages,
        )


class MilImoveisCrawler(BaseKenloCrawler):
    def __init__(self, max_pages: int = 0):
        super().__init__(
            site_url="https://www.milimoveis.com.br",
            imobiliaria_nome="Mil Imóveis",
            prefixo_id="MilImoveis",
            max_pages=max_pages,
        )


class FabricioLopesCrawler(BaseKenloCrawler):
    def __init__(self, max_pages: int = 0):
        super().__init__(
            site_url="https://www.fabriciolopesnegociosimobiliarios.com",
            imobiliaria_nome="Fabrício Lopes Imóveis",
            prefixo_id="FabricioLopes",
            max_pages=max_pages,
        )


class PremiumImobCrawler(BaseKenloCrawler):
    def __init__(self, max_pages: int = 0):
        super().__init__(
            site_url="https://www.premiumimobsjc.com.br",
            imobiliaria_nome="Premium Imob SJC",
            prefixo_id="PremiumImob",
            max_pages=max_pages,
        )


class LTImoveisCrawler(BaseKenloCrawler):
    def __init__(self, max_pages: int = 0):
        super().__init__(
            site_url="https://www.ltimoveis.com",
            imobiliaria_nome="LT Imóveis",
            prefixo_id="LTImoveis",
            max_pages=max_pages,
        )


class ValterGoncalvesCrawler(BaseKenloCrawler):
    def __init__(self, max_pages: int = 0):
        super().__init__(
            site_url="https://www.valtergoncalvesimobiliaria.com.br",
            imobiliaria_nome="Valter Gonçalves Imobiliária",
            prefixo_id="ValterGoncalves",
            max_pages=max_pages,
        )


class AssertivaCrawler(BaseKenloCrawler):
    def __init__(self, max_pages: int = 0):
        super().__init__(
            site_url="https://www.assertivani.com.br",
            imobiliaria_nome="Assertiva Negócios Imobiliários",
            prefixo_id="Assertiva",
            max_pages=max_pages,
        )
