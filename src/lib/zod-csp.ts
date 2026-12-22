import { z } from "zod";

/**
 * La protection des pages (CSP) interdit d'exécuter du texte comme du code : zod ne doit pas
 * l'essayer. À importer avant tout module qui construit un schéma.
 */
z.config({ jitless: true });
