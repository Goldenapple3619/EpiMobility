/**
 * Clé `sessionStorage` de la session SIMULÉE du mode mock (elle imite le cookie serveur).
 * Elle ne contient qu'un identifiant d'utilisateur fictif et une date d'expiration : jamais de
 * mot de passe ni de jeton. En mode http, elle est ignorée et effacée au démarrage.
 */
export const DEMO_SESSION_STORAGE_KEY = 'epimobility.demo-session'
