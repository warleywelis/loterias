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

RESERVA = "https://loteriascaixa-api.herokuapp.com/api/"
erros_caixa = 0  # após 3 falhas seguidas, não insiste mais nesta execução

def reserva(caminho):
    req = urllib.request.Request(RESERVA + caminho, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=40) as r:
        return json.load(r)

def valido(r, n=None):
    return bool(r and r.get("dezenas") and r.get("premiacoes")
                and (n is None or r.get("concurso") == n))

def buscar(loteria, n=None):
    global erros_caixa
    if erros_caixa < 3:
        try:
            r = converter(baixar(f"{loteria}/{n}" if n else loteria))
            if valido(r, n):
                erros_caixa = 0
                return dict(r, fonte="caixa")
        except Exception:
            erros_caixa += 1
    r = reserva(f"{loteria}/{n or 'latest'}")
    if not valido(r, n):
        raise ValueError(f"resultado inválido: {loteria} {n or 'último'}")
    return dict(r, fonte="reserva")

def atualizar(loteria):
    arq = f"dados/{loteria}.json"
    try:
        with open(arq, encoding="utf-8") as f:
            dados = json.load(f)
    except FileNotFoundError:
        dados = {}
    ultimo = buscar(loteria)
    n = ultimo["concurso"]
    dados[str(n)] = ultimo
    # relê os 3 anteriores e o que veio da reserva (a Caixa tem prioridade)
    faltam = [i for i in range(n - 1, 0, -1) if str(i) not in dados or i >= n - 3
              or (erros_caixa < 3 and dados[str(i)].get("fonte") == "reserva")]
    try:
        if ultimo["fonte"] == "reserva" and len(faltam) > 10:  # reserva: histórico de uma vez
            for r in reserva(loteria):
                if valido(r) and str(r["concurso"]) not in dados:
                    dados[str(r["concurso"])] = dict(r, fonte="reserva")
            faltam = [i for i in faltam if str(i) not in dados]
        for i in faltam[:POR_VEZ]:
            try:
                dados[str(i)] = buscar(loteria, i)
            except Exception as e:  # um concurso ausente não derruba a loteria
                print(f"{loteria} {i}: pulado ({e})")
            time.sleep(0.5)
    finally:  # guarda o que já veio, mesmo se parar no meio
        os.makedirs("dados", exist_ok=True)
        with open(arq + ".tmp", "w", encoding="utf-8") as f:
            json.dump(dados, f, ensure_ascii=False, separators=(",", ":"))
        os.replace(arq + ".tmp", arq)
    print(f"{loteria}: último {n} ({ultimo['fonte']}), guardados {len(dados)}")
    return {"concurso": n, "fonte": ultimo["fonte"],
            "proximo": ultimo.get("dataProximoConcurso")}

if __name__ == "__main__":
    status, falhas = {}, []
    for l in LOTERIAS:
        try:
            status[l] = atualizar(l)
        except Exception as e:
            falhas.append(l)
            status[l] = {"erro": str(e)}
            print(f"{l}: FALHOU ({e})")
    os.makedirs("dados", exist_ok=True)
    with open("dados/status.json", "w", encoding="utf-8") as f:
        json.dump(status, f, ensure_ascii=False, indent=1)
    if falhas:
        raise SystemExit("Falharam nas duas fontes: " + ", ".join(falhas))
