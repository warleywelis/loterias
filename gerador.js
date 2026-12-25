function gerarJogos(seed, quantidade) {
    // Gerador pseudo-aleatório baseado em seed (ex: Mulberry32 ou similar)
    let s = seed;
    function random() {
        let t = s += 0x6D2B79F5;
        t = Math.imul(t ^ t >>> 15, t | 1);
        t ^= t + Math.imul(t ^ t >>> 7, t | 65537);
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
    }
    
    let jogos = [];
    for (let i = 0; i < quantidade; i++) {
        let numeros = [];
        while (numeros.length < 6) {
            let num = Math.floor(random() * 60) + 1;
            if (!numeros.includes(num)) {
                numeros.push(num);
            }
        }
        numeros.sort((a, b) => a - b);
        jogos.push(numeros);
    }
    return jogos;
}
