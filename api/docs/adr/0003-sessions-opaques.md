# 0003 : Sessions opaques en base plutôt que JWT

**Contexte.** Le sujet exige des sessions sécurisées et **révocables**, un cookie pour le web et un
token Bearer pour le mobile.

**Décision.** Token aléatoire de 256 bits ; seul son SHA-256 est stocké dans la table `Session`.
Web : cookie `sid` `HttpOnly`, `SameSite=Lax`, `Secure` en production. Mobile : même token renvoyé une
fois au login (`client: "mobile"`) puis envoyé en `Authorization: Bearer`.

**Alternatives.** JWT : sans état, mais impossible à révoquer avant expiration sans liste noire, ce
qui revient à une table de sessions.

**Conséquences.** Révocation immédiate (`/auth/logout`, `/auth/logout-all`).
Une lecture en base par requête, négligeable ici. Une fuite de la base ne donne pas de token
utilisable. Les sessions expirées sont purgées à chaque connexion.
