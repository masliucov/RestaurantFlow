import { PrismaClient, Category } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.product.deleteMany();
  await prisma.user.deleteMany();

  const hash = (pw: string) => bcrypt.hashSync(pw, 10);

  await prisma.user.createMany({
    data: [
      { name: 'Alice Turner',  email: 'staff@demo.com',   password: hash('demo123'), permissions: ['DINING_ROOM'] },
      { name: 'Tom Baker',     email: 'kitchen@demo.com', password: hash('demo123'), permissions: ['KITCHEN'] },
      { name: 'James Bennett', email: 'manager@demo.com', password: hash('demo123'), permissions: ['DINING_ROOM', 'KITCHEN', 'MANAGEMENT'] },
    ],
  });

  await prisma.product.createMany({
    data: [
      // Starters
      { name: 'Cream of Mushroom Soup',  category: Category.STARTER,     price: 5.50,  available: true  },
      { name: 'Chicken Wings',           category: Category.STARTER,     price: 7.00,  available: true  },
      { name: 'Garlic Bread',            category: Category.STARTER,     price: 4.00,  available: true  },
      { name: 'Caesar Salad',            category: Category.STARTER,     price: 6.50,  available: true  },
      { name: 'Calamari',                category: Category.STARTER,     price: 8.50,  available: true  },

      // Main Courses
      { name: 'Grilled Salmon',          category: Category.MAIN_COURSE, price: 18.00, available: true  },
      { name: 'Beef Burger',             category: Category.MAIN_COURSE, price: 14.00, available: true  },
      { name: 'Ribeye Steak',            category: Category.MAIN_COURSE, price: 24.00, available: true  },
      { name: 'Fish & Chips',            category: Category.MAIN_COURSE, price: 13.50, available: true  },
      { name: 'Chicken Alfredo',         category: Category.MAIN_COURSE, price: 15.00, available: true  },
      { name: 'Vegetable Curry',         category: Category.MAIN_COURSE, price: 12.00, available: false },

      // Desserts
      { name: 'Chocolate Brownie',       category: Category.DESSERT,     price: 6.00,  available: true  },
      { name: 'New York Cheesecake',     category: Category.DESSERT,     price: 6.50,  available: true  },
      { name: 'Tiramisu',                category: Category.DESSERT,     price: 6.00,  available: true  },
      { name: 'Ice Cream (3 scoops)',    category: Category.DESSERT,     price: 5.00,  available: true  },

      // Drinks
      { name: 'Still Water (50cl)',      category: Category.DRINK,       price: 2.00,  available: true  },
      { name: 'Sparkling Water (50cl)',  category: Category.DRINK,       price: 2.00,  available: true  },
      { name: 'Orange Juice',            category: Category.DRINK,       price: 3.00,  available: true  },
      { name: 'Coca-Cola',               category: Category.DRINK,       price: 2.50,  available: true  },
      { name: 'Craft Beer (50cl)',       category: Category.DRINK,       price: 5.00,  available: true  },
      { name: 'House Red Wine (dl)',     category: Category.DRINK,       price: 4.00,  available: true  },
      { name: 'House White Wine (dl)',   category: Category.DRINK,       price: 4.00,  available: true  },
    ],
  });

  console.log('Seed complete. Demo accounts:');
  console.log('  staff@demo.com   / demo123  (Alice Turner)  → DINING_ROOM');
  console.log('  kitchen@demo.com / demo123  (Tom Baker)     → KITCHEN');
  console.log('  manager@demo.com / demo123  (James Bennett) → DINING_ROOM + KITCHEN + MANAGEMENT');
}

main().catch(console.error).finally(() => prisma.$disconnect());
