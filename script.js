
// ------------------------ CONSTANTES Y ESTADO ---------------------------


const ROOT_ENDPOINT = 'https://pokeapi.co/api/v2/';
const POKEMON_ENDPOINT = `${ROOT_ENDPOINT}pokemon/`;
const fighters = {}; //Guarda los datos de cada jugador


// ------------------------ HTML ---------------------------


const fightButton = document.getElementById('fight-button');
const resetButton = document.getElementById('reset-button');


// ------------------------ DEBOUNCE ---------------------------


//Debounce - Eliminar llamadas redundantes
const debounce = (fn, delay) => {
    let timer;
    return (...args) => {
        clearTimeout(timer);  //Cada vez que se llama la funcion se cancela el timer anterior e inicia uno nuevo (solo ejecuta la ultima llamada)
        timer = setTimeout(() => fn(...args), delay);
    };
};


// ------------------------ DATOS/FETCH ---------------------------


const loadPokemon = async (name) => {
    try {
        const response = await fetch(POKEMON_ENDPOINT + name);

        if (response.ok) {
            const pokemon = await response.json();
            return {
                name: pokemon.name,
                hp: pokemon.stats[0].base_stat,
                sprite: pokemon.sprites.front_default,
                backSprite: pokemon.sprites.back_default || pokemon.sprites.front_default,
                moves: pokemon.moves.slice(0, 4).map(m => m.move.name),
            };
        } else {
            console.error('No fue posible cargar los datos');
        }
    } catch (e) {
        console.error('La petición falló', e);
    }
};


// ------------------------ PANTALLA ---------------------------


//Actualiza texto y barra de HP de un fighter
const updateHp = (slot) => {
    const fighter = fighters[slot];
    const percent = (fighter.hp / fighter.maxHp) * 100;
    const fill = document.getElementById(`hp-fill-${slot}`);

    document.getElementById(`hp-${slot}`).textContent = `HP: ${fighter.hp} / ${fighter.maxHp}`;
    fill.style.width = `${percent}%`;

    // verde, amarillo o rojo según el HP que quede
    fill.className = 'hp-fill';
    if (percent <= 20) fill.classList.add('low');
    else if (percent <= 50) fill.classList.add('medium');
};


//Carga un pokemon y dibuja el HP y los 4 movimientos
const drawPokemon = async(name, slot) => {
    const details = document.getElementById(`details-${slot}`);
    details.textContent = 'Cargando...';
    fighters[slot] = null;  // todavía no hay luchador en este lado
    checkReady();  

    const pokemon = await loadPokemon(name);

    if (pokemon) {
        fighters[slot] = { name: pokemon.name, hp: pokemon.hp, maxHp: pokemon.hp };  // guardamos su HP
        checkReady();

        details.innerHTML = `
            <img src="${pokemon.sprite}" data-front="${pokemon.sprite}" data-back="${pokemon.backSprite}">
            <div class="info">
                <h3>${pokemon.name}</h3>
                <div class="hp-bar"><div class="hp-fill" id="hp-fill-${slot}"></div></div>
                <p id="hp-${slot}"></p>
            </div>
            <div class="moves">
                ${pokemon.moves.map(move => `<button>${move}</button>`).join('')}
            </div>
        `;
        updateHp(slot);

        // cada botón de movimiento ataca al rival
        details.querySelectorAll('button').forEach(button => {
            button.addEventListener('click', () => attack(slot));
        });
    } else {
        details.textContent = 'No se encontró el Pokemon';
    }
};


//Hace un fetch en cada pausa y dibuja las sugerencias
const drawSuggestions = async (text, slot) => {
    const list = document.getElementById(`suggestions-${slot}`);
    const input = document.getElementById(`search-${slot}`);
    const query = text.trim().toLowerCase();

    list.innerHTML = '';
    if (!query) return;

    list.innerHTML = '<li>Buscando...</li>';

    try {
        const response = await fetch(`${POKEMON_ENDPOINT}?limit=1000`);
        if (!response.ok) throw new Error('fetch falló');
        const data = await response.json();

        // Si el usuario siguió escribiendo mientras esperaba, descartar esta respuesta
        if (input.value.trim().toLowerCase() !== query) return;

        const matches = data.results
            .map(p => p.name)
            .filter(name => name.startsWith(query))
            .slice(0, 5);

        list.innerHTML = '';

        if (matches.length === 0) {
            list.innerHTML = '<li>Sin resultados</li>';
            return;
        }

        matches.forEach(name => {
            const li = document.createElement('li');
            li.textContent = name;
            li.addEventListener('click', () => {
                input.value = name;
                list.innerHTML = '';
                drawPokemon(name, slot);
            });
            list.appendChild(li);
        });
    } catch (e) {
        console.error('La búsqueda falló', e);
        list.innerHTML = '<li>Error al buscar</li>';
    }
};


// ------------------------ BATALLA ---------------------------


//Muestra el botón de pelear solo cuando hay dos luchadores elegidos
const checkReady = () => {
    fightButton.hidden = !(fighters[1] && fighters[2]);
};


//Empieza la pelea, esconde los buscadores y posiciona jugadores
const startBattle = () => {
    document.body.classList.add('battle');
    fightButton.hidden = true;

    const myImage = document.querySelector('#details-1 img');
    myImage.src = myImage.dataset.back;
};


//Ataque, quita HP aleatorio al rival
const attack = (attackerSlot) => {
    if (!document.body.classList.contains('battle')) return;  
    const targetSlot = attackerSlot === 1 ? 2 : 1;  // el rival es el otro lado
    const target = fighters[targetSlot];
    if (!target) return;  // si el rival no está elegido, no acciona nada

    // el atacante da un saltito
    const attackerImg = document.querySelector(`#details-${attackerSlot} img`);
    attackerImg.classList.add('jump');
    attackerImg.addEventListener('animationend', () => {
        attackerImg.classList.remove('jump');
    }, { once: true });

    const damage = Math.floor(Math.random() * 30) + 5;  // daño entre 5 y 34
    target.hp = Math.max(0, target.hp - damage);        // el HP no baja de 0

    updateHp(targetSlot);

    if (target.hp === 0) {      // Si el rival llega a 0 HP, se acabó
        endBattle(attackerSlot);
    }
};


//Cuando termina la pelea anuncia al ganador, bloquea los botones y activa modo "finished"
const endBattle = (winnerSlot) => {
    const loserSlot = winnerSlot === 1 ? 2 : 1;

    document.querySelectorAll('.moves button').forEach(button => {
        button.disabled = true;
    });

    document.body.classList.add('finished');
    const myImage = document.querySelector('#details-1 img');
    myImage.src = myImage.dataset.front;

    const winnerImg = document.querySelector(`#details-${winnerSlot} img`);
    winnerImg.classList.remove('jump');  // por si justo estaba saltando por el ataque
    winnerImg.classList.add('victory');

    document.querySelector(`#details-${loserSlot} img`).classList.add('defeated');

    document.getElementById('result-text').textContent = `¡Ganó ${fighters[winnerSlot].name}!`;
    document.getElementById('result').hidden = false;
};


//Reinicio, vuelve al picker con todo vacío
const resetBattle = () => {
    [1, 2].forEach(slot => {
        fighters[slot] = null;
        document.getElementById(`search-${slot}`).value = '';
        document.getElementById(`details-${slot}`).innerHTML = '';
        document.getElementById(`suggestions-${slot}`).innerHTML = '';
    });
    document.getElementById('result').hidden = true;

    document.body.classList.remove('battle', 'finished');
    checkReady();
};


// ------------------------ EVENTOS ---------------------------


//Conecta buscador con el debounce y las sugerencias
const setupSearch = (slot) => {
    const input = document.getElementById(`search-${slot}`);
    const debouncedSuggest = debounce(drawSuggestions, 600);  //drawSugestions + espera

    input.addEventListener('input', () => {  // llama en cada tecla, pero solo se ejecuta la última
        debouncedSuggest(input.value, slot); 
    });
};

setupSearch(1);
setupSearch(2);

fightButton.addEventListener('click', startBattle);
resetButton.addEventListener('click', resetBattle);


