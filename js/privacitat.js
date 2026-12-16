// La caixa "Les teves cerques, en aquest navegador" de privacitat.html: qui no
// vol que es registrin les seves cerques s'hi pot oposar des d'aquí.
//
// "No registris les meves cerques" fa tres coses, totes en aquest navegador i
// prou (el localStorage és de cada navegador i de cada aparell):
//
//   1. desa la marca CLAU_OPOSICIO, que diu que no se n'han d'enviar més;
//   2. esborra l'identificador (rimador_usuari_id);
//   3. esborra les cerques que esperaven connexió per enviar-se
//      (CLAU_CERQUES_PENDENTS de js/script.js).
//
// La marca va la primera a posta: si el navegador falla a mitges, el que no es
// pot perdre és el "no".
//
// QUI HA DE RESPECTAR LA MARCA ÉS js/script.js: registrarCerca() i
// registrarTrampa() no han d'enviar res ni fabricar cap identificador si hi és.
// Mentre no ho facin, aquest botó només esborra l'identificador, i la cerca
// següent en torna a crear un (vegeu el punt 1 de la llista del capdamunt de
// privacitat.html).
//
// La marca es pot desar sense demanar permís a ningú: només serveix per
// recordar el "no".
//
// L'IDENTIFICADOR QUE S'ACABA D'ESBORRAR ES CONTINUA ENSENYANT, també a posta:
// les cerques que ja són al full no s'esborren soles, i per demanar-nos que
// ho fem, la persona ens l'ha de poder enviar. Si desaparegués de la pantalla
// en prémer el botó, ja no hi hauria manera de saber quin era.

(function () {
    'use strict';

    const CLAU_ID = 'rimador_usuari_id';
    const CLAU_PENDENTS = 'rimador.cerques.pendents.v1';
    const CLAU_OPOSICIO = 'rimador.cerques.oposicio.v1';

    const el = {
        estat: document.getElementById('oposicio-estat'),
        identificador: document.getElementById('oposicio-identificador'),
        codi: document.getElementById('oposicio-codi'),
        botoOposicio: document.getElementById('boto-oposicio'),
        botoReactivar: document.getElementById('boto-reactivar'),
        esborrar: document.getElementById('oposicio-esborrar'),
        correu: document.getElementById('oposicio-correu'),
    };
    if (!el.estat) return;

    // El que s'ha esborrat en aquesta visita (vegeu la capçalera).
    let esborrat = null;

    // Amb les dades del lloc barrades, o en alguna navegació privada, el
    // localStorage peta en tocar-lo: no hi ha res desat ni res per desar.
    function hiHaMagatzem() {
        try {
            const prova = 'rimador.prova';
            localStorage.setItem(prova, '1');
            localStorage.removeItem(prova);
            return true;
        } catch (error) {
            return false;
        }
    }

    function llegir(clau) {
        try { return localStorage.getItem(clau); } catch (error) { return null; }
    }

    function enllacDeCorreu(id) {
        const assumpte = 'Esborrar les meves cerques';
        const cos = "Hola! Voldria que esborréssiu les cerques d'aquest identificador: " + id;
        return 'mailto:hola@rimador.cat?subject=' + encodeURIComponent(assumpte)
            + '&body=' + encodeURIComponent(cos);
    }

    function amagarTot() {
        el.identificador.hidden = true;
        el.botoOposicio.hidden = true;
        el.botoReactivar.hidden = true;
        el.esborrar.hidden = true;
    }

    function pintar() {
        if (!hiHaMagatzem()) {
            amagarTot();
            el.estat.textContent = "Aquest navegador no ens deixa desar res, o sigui que no hi tens cap identificador.";
            return;
        }

        const oposat = llegir(CLAU_OPOSICIO) !== null;
        const id = llegir(CLAU_ID);
        const mostrat = id || esborrat;

        if (oposat) {
            el.estat.textContent = esborrat
                ? "Fet: hem esborrat l'identificador d'aquest navegador i ja no registrem les teves cerques."
                : 'En aquest navegador no registrem les teves cerques.';
        } else if (id) {
            el.estat.textContent = 'Registrem les teves cerques amb aquest identificador:';
        } else {
            el.estat.textContent = "Encara no has fet cap cerca des d'aquest navegador, o sigui que no hi tens cap identificador.";
        }

        el.identificador.hidden = !mostrat;
        el.codi.textContent = mostrat || '';
        el.botoOposicio.hidden = oposat;
        el.botoReactivar.hidden = !oposat;
        el.esborrar.hidden = !mostrat;
        if (mostrat) el.correu.href = enllacDeCorreu(mostrat);
    }

    el.botoOposicio.addEventListener('click', () => {
        const id = llegir(CLAU_ID);
        try {
            localStorage.setItem(CLAU_OPOSICIO, '1');
            localStorage.removeItem(CLAU_ID);
            localStorage.removeItem(CLAU_PENDENTS);
        } catch (error) {
            // Ho dirà el pintar(): sense magatzem no hi ha res a fer.
        }
        if (id) esborrat = id;
        pintar();
    });

    el.botoReactivar.addEventListener('click', () => {
        try { localStorage.removeItem(CLAU_OPOSICIO); } catch (error) {}
        esborrat = null;
        pintar();
        el.estat.textContent = 'Fet: tornem a registrar les teves cerques.';
    });

    // Si en una altra pestanya es fa una cerca (o es prem el botó), aquí es veu
    // sense haver de recarregar.
    window.addEventListener('storage', pintar);

    pintar();
})();
