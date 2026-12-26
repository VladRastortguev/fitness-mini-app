import "dotenv/config";

import postgres from "@prisma/orm-postgres/runtime";
import { contractFromJson } from "@prisma/orm-postgres/static";

import contractJson from "../src/prisma/contract.json" with {
  type: "json",
};

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is not configured.");
}

const contract = contractFromJson(contractJson);

const db = postgres({
  contract,
  url: process.env.DATABASE_URL,
});

const muscleGroups = [
  ["Грудные мышцы", "chest"],
  ["Широчайшие мышцы спины", "lats"],
  ["Трапециевидные мышцы", "trapezius"],
  ["Дельтовидные мышцы", "deltoids"],
  ["Бицепсы", "biceps"],
  ["Трицепсы", "triceps"],
  ["Предплечья", "forearms"],
  ["Пресс", "abs"],
  ["Ягодичные мышцы", "glutes"],
  ["Квадрицепсы", "quadriceps"],
  ["Бицепс бедра", "hamstrings"],
  ["Икроножные мышцы", "calves"],
  ["Разгибатели спины", "lower-back"],
];

const equipmentItems = [
  ["Собственный вес", "bodyweight"],
  ["Гантели", "dumbbells"],
  ["Штанга", "barbell"],
  ["Скамья", "bench"],
  ["Турник", "pull-up-bar"],
  ["Эспандер", "resistance-band"],
  ["Тренажёр", "machine"],
  ["Гиря", "kettlebell"],
  ["Коврик", "mat"],
  ["Блочный тренажёр", "cable-machine"],
];

let createdMuscles = 0;
let createdEquipment = 0;

await db.connect();

try {
  for (const [name, slug] of muscleGroups) {
    const existing = await db.orm.public.MuscleGroup
      .whereUnique({ slug })
      .first();

    if (existing) {
      continue;
    }

    await db.orm.public.MuscleGroup.create({
      name,
      slug,
      description: null,
    });

    createdMuscles++;
  }

  for (const [name, slug] of equipmentItems) {
    const existing = await db.orm.public.EquipmentItem
      .whereUnique({ slug })
      .first();

    if (existing) {
      continue;
    }

    await db.orm.public.EquipmentItem.create({
      name,
      slug,
      description: null,
    });

    createdEquipment++;
  }

  console.log("Exercise dictionaries are ready.");
  console.log(`Created muscle groups: ${createdMuscles}`);
  console.log(`Created equipment items: ${createdEquipment}`);
} finally {
  await db.close();
}