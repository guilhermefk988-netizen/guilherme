
const textos = document.querySelectorAll(".textoMin")
const butãoPassar = document.querySelector(".passarTexto")
let numero = 0

butãoPassar.addEventListener('click', function () {
    const textoAtivo = document.querySelector(".textoMin.ativo")
    textoAtivo.classList.remove("ativo")

    if (numero >= textos.length - 1) {
        numero = 0
    } else {
        numero++
    }
    textos[numero].classList.add("ativo")
}) 