# EventLoc

Marketplace française de location de matériel événementiel (photobooths, baby-foot, gaming, mobilier, audiovisuel…).

Monorepo **pnpm + Turborepo** :

| Dossier | Rôle | Techno |
| --- | --- | --- |
| `apps/api` | API REST, logique métier, paiements | NestJS 11, Prisma 6, PostgreSQL, Stripe Connect |
| `apps/web` | Site public, espaces client / loueur / admin | Next.js 15, React 19, Tailwind 4 |

## Démarrage (Windows / PowerShell)

Prérequis : Node 22.18+ (ou 24), pnpm 10, Docker Desktop démarré.

> Windows : arrêtez l'API avant `pnpm build`, sinon `prisma generate` ne peut pas remplacer le moteur Prisma verrouillé (erreur `EPERM`).

```powershell
pnpm install
```

```powershell
docker compose up -d
```

```powershell
pnpm --filter api exec prisma migrate dev
```

```powershell
pnpm db:seed
```

```powershell
pnpm dev
```

- Site : http://localhost:3000
- API : http://localhost:4000 (`GET /health`)

Les variables sont dans `apps/api/.env` (modèle : `apps/api/.env.example`) et `apps/web/.env.local` (`NEXT_PUBLIC_API_URL`).

### Comptes de démonstration (créés par le seed)

Mot de passe commun : `eventloc123`

| Rôle | E-mail |
| --- | --- |
| Administrateur | admin@eventloc.fr |
| Loueur (Paris) | loueur@eventloc.fr |
| Loueur (Lyon) | loueur2@eventloc.fr |
| Client | client@eventloc.fr |

Un administrateur ne peut pas être créé par l'inscription : il vient du seed ou d'une promotion par un autre admin.

## Fonctionnalités

- **Catalogue & recherche** : par mot-clé, catégorie, ville, tri par prix ; fiches produit, pages boutique, notes.
- **Réservation** : dates, quantité, livraison / installation + adresse ; disponibilité et prix calculés en direct.
  Cycle : `En attente` → `Acceptée` (ou `Refusée`) → `Payée` → `Terminée`, annulation possible avant paiement.
- **Stock** : le stock est vérifié à l'acceptation dans une transaction sérialisable : pas de surbooking.
- **Devis** : demande client → proposition de prix du loueur → acceptation = réservation acceptée au prix du devis.
- **Messagerie** entre clients et loueurs.
- **Avis** : uniquement après une réservation terminée, un avis par réservation.
- **Espace loueur** : boutique, annonces & stock, réservations, devis, revenus nets / commission, activation Stripe.
- **Administration** : statistiques, utilisateurs (rôle, suspension), modération des annonces, catégories,
  réservations & paiements, taux de commission.

### Argent

- Montants stockés en **centimes** (entiers). Le prix est toujours recalculé par le serveur.
- La commission est **figée sur la réservation** au moment de l'acceptation : changer le taux ne modifie pas l'historique.

## Paiements — Stripe Connect

Sans `STRIPE_SECRET_KEY`, l'API fonctionne en **mode « paiement simulé »** : le bouton « Payer » marque la réservation
comme payée sans transaction. L'espace loueur l'indique clairement.

Pour activer Stripe (mode test) :

1. Renseigner `STRIPE_SECRET_KEY` (clé `sk_test_…`) dans `apps/api/.env`.
2. Écouter les webhooks en local (Stripe CLI) puis copier le secret `whsec_…` dans `STRIPE_WEBHOOK_SECRET` :

   ```powershell
   stripe listen --forward-to localhost:4000/payments/webhook
   ```

3. Le loueur clique « Activer les paiements Stripe » (compte **Express**, onboarding hébergé par Stripe).
4. Le client paie via **Stripe Checkout** ; `application_fee_amount` = commission EventLoc,
   `transfer_data.destination` = compte du loueur. La réservation passe à « Payée » **uniquement** à réception du
   webhook signé `checkout.session.completed`.

## Base de données — Supabase

Remplacer dans `apps/api/.env` :

- `DATABASE_URL` → URL « Transaction pooler » de Supabase (port 6543, ajouter `?pgbouncer=true`)
- `DIRECT_URL` → URL « Direct connection » (utilisée par `prisma migrate`)

Puis :

```powershell
pnpm --filter api exec prisma migrate deploy
```

## Tests

```powershell
pnpm test
```

Teste la logique pure de prix, durée, chevauchement, stock et commission (`apps/api/test/pricing.test.ts`).

## Non inclus (prochaines étapes)

- Upload de photos (aujourd'hui : URL d'image ; prévu : Supabase Storage).
- Notifications e-mail, messagerie temps réel (rafraîchissement toutes les 5 s), pagination du catalogue.
- Remboursements Stripe lors d'une annulation après paiement.
- Multilingue, applications mobiles (phase 2).
