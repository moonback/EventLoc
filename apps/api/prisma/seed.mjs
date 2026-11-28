// Données de démonstration. Comptes de test (mot de passe commun : eventloc123) :
//   admin@eventloc.fr (ADMIN), loueur@eventloc.fr et loueur2@eventloc.fr (RENTER), client@eventloc.fr (CLIENT)
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

try {
  process.loadEnvFile();
} catch {}

const prisma = new PrismaClient();
const passwordHash = await bcrypt.hash('eventloc123', 10);

const categories = [
  ['Photobooths & bornes photo', 'photobooth'],
  ['Baby-foot & jeux de table', 'jeux-de-table'],
  ['Gaming & consoles', 'gaming'],
  ['Jeux & animations', 'animations'],
  ['Mobilier & réception', 'mobilier'],
  ['Audiovisuel', 'audiovisuel'],
];

async function user(email, name, role) {
  return prisma.user.upsert({ where: { email }, update: {}, create: { email, name, role, passwordHash } });
}

const cat = {};
for (const [name, slug] of categories) {
  cat[slug] = await prisma.category.upsert({ where: { slug }, update: { name }, create: { name, slug } });
}

await user('admin@eventloc.fr', 'Admin EventLoc', 'ADMIN');
await user('client@eventloc.fr', 'Camille Martin', 'CLIENT');
const r1 = await user('loueur@eventloc.fr', 'Studio Flash', 'RENTER');
const r2 = await user('loueur2@eventloc.fr', 'Fiesta Location', 'RENTER');

const s1 = await prisma.shop.upsert({
  where: { ownerId: r1.id },
  update: {},
  create: { ownerId: r1.id, name: 'Studio Flash', city: 'Paris', description: 'Photobooths et matériel audiovisuel pour vos événements en Île-de-France.' },
});
const s2 = await prisma.shop.upsert({
  where: { ownerId: r2.id },
  update: {},
  create: { ownerId: r2.id, name: 'Fiesta Location', city: 'Lyon', description: 'Jeux, mobilier et animations pour anniversaires et soirées.' },
});

const products = [
  [s1, 'photobooth', 'Borne photo Selfie Pro', "Borne photo tactile avec impression instantanée 10x15, fond vert et accessoires.", 'Paris', 18900, 2, true, 4900, 3900],
  [s1, 'photobooth', 'Miroir magique photobooth', 'Miroir interactif plein pied avec animations et galerie en ligne.', 'Paris', 24900, 1, true, 5900, 4900],
  [s1, 'audiovisuel', 'Pack sonorisation 1000 W', 'Deux enceintes actives, table de mixage et micro sans fil.', 'Paris', 9900, 3, true, 3900, 2900],
  [s1, 'audiovisuel', 'Vidéoprojecteur Full HD + écran', 'Vidéoprojecteur 4000 lumens avec écran trépied 2 m.', 'Paris', 6900, 2, false, 0, 0],
  [s2, 'jeux-de-table', 'Baby-foot professionnel', 'Baby-foot de compétition en bois massif, idéal pour les soirées.', 'Lyon', 7900, 2, true, 4500, 0],
  [s2, 'jeux-de-table', 'Table de billard pliante', 'Billard 7 pieds avec queues et boules.', 'Lyon', 8900, 1, true, 6500, 2000],
  [s2, 'gaming', 'Station gaming PS5 + écran 55"', 'Console PS5, deux manettes, écran 55 pouces et sélection de jeux.', 'Lyon', 11900, 2, true, 3500, 1500],
  [s2, 'animations', 'Machine à barbe à papa', 'Machine professionnelle avec 100 cornets et sucre aromatisé.', 'Lyon', 5900, 3, false, 0, 0],
  [s2, 'mobilier', 'Lot de 10 mange-debout', 'Mange-debout pliants avec housses blanches.', 'Lyon', 4900, 5, true, 3000, 2000],
  [s1, 'gaming', 'Borne d’arcade rétro', 'Borne d’arcade avec 3000 jeux classiques.', 'Paris', 9900, 1, true, 4900, 0],
];

if ((await prisma.product.count()) === 0) {
  for (const [shop, slug, title, description, city, pricePerDayCents, stock, deliveryAvailable, deliveryPriceCents, installationPriceCents] of products) {
    await prisma.product.create({
      data: { shopId: shop.id, categoryId: cat[slug].id, title, description, city, pricePerDayCents, stock, deliveryAvailable, deliveryPriceCents, installationPriceCents },
    });
  }
}

await prisma.setting.upsert({ where: { key: 'commissionPercent' }, update: {}, create: { key: 'commissionPercent', value: '15' } });

console.log('Seed terminé.');
await prisma.$disconnect();
