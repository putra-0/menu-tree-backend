import 'reflect-metadata';
import * as dotenv from 'dotenv';
dotenv.config();

import { DataSource } from 'typeorm';
import { Menu } from '../../menus/entities/menu.entity';
import slugify from 'slugify';

// wrapper slugify yang lebih rapih
function makeSlug(str: string) {
  return slugify(str, {
    lower: true,
    strict: false,
    trim: true,
  });
}

async function insertNode(repo: any, data: Partial<Menu>) {
  // ensure slug
  if (!data.slug && data.name) {
    (data as any).slug = makeSlug(data.name);
  }

  const node = repo.create(data);
  return repo.save(node);
}

async function main() {
  const ds = new DataSource({
    type: 'postgres',
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 5432),
    username: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASS || '',
    database: process.env.DB_NAME || 'menu_tree',
    entities: [Menu],
    synchronize: false,
  });

  await ds.initialize();
  const repo = ds.getRepository(Menu);

  console.log('[seed] clearing menu table');
  await repo.clear();

  console.log('[seed] inserting menu tree');

  const systemManagement = await insertNode(repo, {
    name: 'system management',
    parentId: null,
    depth: 1,
    order: 1,
  });

  const systemManagementNode = await insertNode(repo, {
    name: 'SystemManagement',
    parentId: systemManagement.id,
    depth: 2,
    order: 1,
  });

  const systems = await insertNode(repo, {
    name: 'Systems',
    parentId: systemManagementNode.id,
    depth: 3,
    order: 1,
  });

  await insertNode(repo, {
    name: 'System Code',
    parentId: systems.id,
    depth: 4,
    order: 1,
  });
  await insertNode(repo, {
    name: 'Code Registration',
    parentId: systems.id,
    depth: 4,
    order: 2,
  });
  await insertNode(repo, {
    name: 'Code Registration - 2',
    parentId: systems.id,
    depth: 4,
    order: 3,
  });
  await insertNode(repo, {
    name: 'Properties',
    parentId: systems.id,
    depth: 4,
    order: 4,
  });

  const menusNode = await insertNode(repo, {
    name: 'Menus',
    parentId: systems.id,
    depth: 4,
    order: 5,
  });
  await insertNode(repo, {
    name: 'Menu Registration',
    parentId: menusNode.id,
    depth: 5,
    order: 1,
  });

  const apiList = await insertNode(repo, {
    name: 'APIList',
    parentId: systems.id,
    depth: 4,
    order: 6,
  });
  await insertNode(repo, {
    name: 'API Registration',
    parentId: apiList.id,
    depth: 5,
    order: 1,
  });
  await insertNode(repo, {
    name: 'API Edit',
    parentId: apiList.id,
    depth: 5,
    order: 2,
  });

  const usersGroups = await insertNode(repo, {
    name: 'Users & Groups',
    parentId: systemManagementNode.id,
    depth: 3,
    order: 2,
  });
  const users = await insertNode(repo, {
    name: 'Users',
    parentId: usersGroups.id,
    depth: 4,
    order: 1,
  });
  await insertNode(repo, {
    name: 'User Account Registration',
    parentId: users.id,
    depth: 5,
    order: 1,
  });

  const groups = await insertNode(repo, {
    name: 'Groups',
    parentId: usersGroups.id,
    depth: 4,
    order: 2,
  });
  await insertNode(repo, {
    name: 'User Group Registration',
    parentId: groups.id,
    depth: 5,
    order: 1,
  });

  const koreanRoot = await insertNode(repo, {
    name: '사용자 승인',
    parentId: usersGroups.id,
    depth: 4,
    order: 3,
  });
  await insertNode(repo, {
    name: '사용자 승인 상세',
    parentId: koreanRoot.id,
    depth: 5,
    order: 1,
  });

  console.log('[seed] done');

  await ds.destroy();
}

main().catch((err) => {
  console.error('[seed] error', err);
  process.exit(1);
});
