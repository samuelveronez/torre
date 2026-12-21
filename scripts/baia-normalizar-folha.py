"""Normaliza uma folha de sprites gerada por IA para a Baía ilustrada.

Separa as células da grade, recorta cada desenho, remove respingos soltos e remonta a folha com
uma escala única, base alinhada embaixo e desenho centrado. Saída: PNG com fundo transparente,
células quadradas, pronta para `public/baia/`.

Uso (precisa de Pillow):
  python scripts/baia-normalizar-folha.py ORIGEM.webp public/baia/escritorios.png 3 3
  python scripts/baia-normalizar-folha.py ORIGEM.webp public/baia/terrenos.png 3 1

A origem precisa ter fundo transparente (alfa). Os originais ficam fora do git.
Parâmetros opcionais: --celula 576  --largura 0.94  --altura 0.96
"""
import argparse
from PIL import Image, ImageFilter


def miolo(celula):
    alfa = celula.getchannel('A').point(lambda v: 255 if v > 60 else 0)
    aberto = alfa.filter(ImageFilter.MinFilter(9)).filter(ImageFilter.MaxFilter(9))
    return aberto, aberto.getbbox()


def normalizar(origem, destino, colunas, linhas, celula_saida, preench_l, preench_a, margem=8):
    img = Image.open(origem).convert('RGBA')
    cw, ch = img.width // colunas, img.height // linhas
    recortes = []
    for r in range(linhas):
        for c in range(colunas):
            celula = img.crop((c * cw, r * ch, (c + 1) * cw, (r + 1) * ch))
            mascara, caixa = miolo(celula)
            if not caixa:
                recortes.append(None)
                continue
            # Mantém a franja da borda e descarta respingos soltos.
            ampla = mascara.filter(ImageFilter.MaxFilter(13))
            limpa = Image.new('RGBA', celula.size, (0, 0, 0, 0))
            limpa.paste(celula, (0, 0), ampla)
            x0, y0, x1, y1 = caixa
            recortes.append(limpa.crop((max(x0 - 6, 0), max(y0 - 6, 0), min(x1 + 6, cw), min(y1 + 6, ch))))
    escala = min(
        min(celula_saida * preench_l / i.width, (celula_saida - margem) * preench_a / i.height)
        for i in recortes if i
    )
    folha = Image.new('RGBA', (celula_saida * colunas, celula_saida * linhas), (0, 0, 0, 0))
    for n, recorte in enumerate(recortes):
        if recorte is None:
            continue
        r, c = divmod(n, colunas)
        w, h = round(recorte.width * escala), round(recorte.height * escala)
        pequeno = recorte.resize((w, h), Image.LANCZOS)
        folha.alpha_composite(pequeno, (c * celula_saida + (celula_saida - w) // 2, r * celula_saida + celula_saida - margem - h))
    folha.save(destino, optimize=True)
    print(destino, folha.size, 'escala', round(escala, 3))


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('origem')
    p.add_argument('destino')
    p.add_argument('colunas', type=int)
    p.add_argument('linhas', type=int)
    p.add_argument('--celula', type=int, default=576)
    p.add_argument('--largura', type=float, default=0.94)
    p.add_argument('--altura', type=float, default=0.96)
    a = p.parse_args()
    normalizar(a.origem, a.destino, a.colunas, a.linhas, a.celula, a.largura, a.altura)
