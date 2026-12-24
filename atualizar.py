#!/usr/bin/env python3
"""Baixa resultados da Caixa para dados/<loteria>.json (só a biblioteca padrão)."""
import json, os, ssl, time, urllib.request
BASE = "https://servicebus2.caixa.gov.br/portaldeloterias/api/"
LOTERIAS = ("megasena lotofacil quina lotomania timemania duplasena "
            "diadesorte supersete maismilionaria").split()
POR_VEZ = int(os.environ.get("POR_VEZ", "150"))  # histórico antigo por execução

def baixar(caminho):
    req = urllib.request.Request(BASE + caminho, headers={
        "User-Agent": "Mozilla/5.0", "Accept": "application/json"})
    for espera in (2, 8, None):
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                return json.load(r)
        except Exception as e:
            if espera is None:
                raise
            time.sleep(espera)

def converter(c):
    return {
        "concurso": c["numero"], "data": c["dataApuracao"],
        "dezenas": c["listaDezenas"] + (c.get("listaDezenasSegundoSorteio") or []),
        "trevos": c.get("trevosSorteados") or [],
        "mesSorte": (c.get("nomeTimeCoracaoMesSorte") or "").strip("\x00 "),
        "timeCoracao": (c.get("nomeTimeCoracaoMesSorte") or "").strip("\x00 "),
        "premiacoes": [{"faixa": p["faixa"], "descricao": p.get("descricaoFaixa"),
                        "ganhadores": p["numeroDeGanhadores"],
                        "valorPremio": p["valorPremio"]}
                       for p in c.get("listaRateioPremio") or []],
        "valorArrecadado": c.get("valorArrecadado"),
        "acumulou": c.get("acumulado"),
        "dataProximoConcurso": c.get("dataProximoConcurso"),
        "valorEstimadoProximoConcurso": c.get("valorEstimadoProximoConcurso"),
    }

def atualizar(loteria):
    arq = f"dados/{loteria}.json"
    try:
        with open(arq, encoding="utf-8") as f:
            dados = json.load(f)
    except FileNotFoundError:
        dados = {}
    ultimo = converter(baixar(loteria))
    n = ultimo["concurso"]
    dados[str(n)] = ultimo
    # os 3 anteriores são relidos, pois o rateio pode ser corrigido
    faltam = [i for i in range(n - 1, 0, -1) if str(i) not in dados or i >= n - 3]
    try:
        for i in faltam[:POR_VEZ]:
            dados[str(i)] = converter(baixar(f"{loteria}/{i}"))
            time.sleep(0.5)
    finally:  # guarda o que já veio, mesmo se parar no meio
        os.makedirs("dados", exist_ok=True)
        with open(arq + ".tmp", "w", encoding="utf-8") as f:
            json.dump(dados, f, ensure_ascii=False, separators=(",", ":"))
        os.replace(arq + ".tmp", arq)
    print(f"{loteria}: último {n}, guardados {len(dados)}")

if __name__ == "__main__":
    falhas = []
    for l in LOTERIAS:
        try:
            atualizar(l)
        except Exception as e:
            falhas.append(l)
            print(f"{l}: FALHOU ({e})")
    if falhas:
        raise SystemExit("Falharam: " + ", ".join(falhas))
