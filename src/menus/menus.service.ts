import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreateMenuDto } from './dto/create-menu.dto';
import { UpdateMenuDto } from './dto/update-menu.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull, FindOperator } from 'typeorm';
import { Menu } from './entities/menu.entity';
import slugify from 'slugify';

@Injectable()
export class MenusService {
  constructor(
    @InjectRepository(Menu)
    private menuRepository: Repository<Menu>,
  ) {}

  /**
   * Generate a unique slug based on input.
   * Result: base, base-2, base-3, ...
   */
  private async generateUniqueSlug(input: string): Promise<string> {
    const base = slugify(input || 'menu', {
      lower: true,
      strict: false,
      trim: true,
    });
    let slug = base;
    let count = 1;

    // loop until slug is unique
    while (await this.menuRepository.findOne({ where: { slug } })) {
      count += 1;
      slug = `${base}-${count}`;
    }

    return slug;
  }

  /**
   * Convert parentId to value suitable for TypeORM where clause.
   */
  private parentWhereValue(
    parentId: string | null | undefined,
  ): string | FindOperator<any> {
    return parentId ? parentId : IsNull();
  }

  async create(dto: CreateMenuDto): Promise<Menu> {
    const menu = this.menuRepository.create(dto);

    // SLUG: generate if not provided; ensure uniqueness if provided
    if (!dto.slug) {
      if (!dto.name) {
        throw new BadRequestException('Name is required to generate slug');
      }
      menu.slug = await this.generateUniqueSlug(dto.name);
    } else {
      const exist = await this.menuRepository.findOne({
        where: { slug: dto.slug },
      });
      menu.slug = exist ? await this.generateUniqueSlug(dto.slug) : dto.slug;
    }

    // DEPTH
    if (dto.parentId) {
      const parent = await this.menuRepository.findOne({
        where: { id: dto.parentId },
      });
      if (!parent) throw new NotFoundException('Parent menu not found');
      menu.depth = parent.depth + 1;
    } else {
      menu.depth = 1;
      menu.parentId = null;
    }

    // ORDER -> append to siblings
    const siblingsCount = await this.menuRepository.count({
      where: { parentId: this.parentWhereValue(dto.parentId) },
    });
    menu.order = siblingsCount + 1;

    return this.menuRepository.save(menu);
  }

  async findAll(): Promise<Menu[]> {
    const menus = await this.menuRepository.find({
      relations: ['children'],
      order: { order: 'ASC' },
    });

    return this.buildTree(menus);
  }

  private buildTree(menus: Menu[], parentId: string | null = null): Menu[] {
    return menus
      .filter((menu) => menu.parentId === parentId)
      .map((menu) => ({
        ...menu,
        children: this.buildTree(menus, menu.id),
      }));
  }

  async findOne(id: string): Promise<Menu> {
    const menu = await this.menuRepository.findOne({
      where: { id },
      relations: ['children'],
    });

    if (!menu) throw new NotFoundException('Menu not found');
    return menu;
  }

  async update(id: string, updateMenuDto: UpdateMenuDto): Promise<Menu> {
    const menu = await this.findOne(id);
    const originalName = menu.name;
    const originalSlug = menu.slug;

    // apply dto fields
    Object.assign(menu, updateMenuDto);

    // handle slug logic:
    // - if client provided slug (non-empty) -> ensure uniqueness
    // - if slug not provided but name changed -> regenerate
    // - otherwise keep original slug
    if ('slug' in updateMenuDto) {
      // client explicitly provided slug field
      if (updateMenuDto.slug) {
        const conflict = await this.menuRepository.findOne({
          where: { slug: updateMenuDto.slug },
        });
        if (conflict && conflict.id !== menu.id) {
          menu.slug = await this.generateUniqueSlug(updateMenuDto.slug);
        } else {
          menu.slug = updateMenuDto.slug;
        }
      } else {
        // client set slug to null/empty -> regenerate from name
        menu.slug = await this.generateUniqueSlug(menu.name || 'menu');
      }
    } else {
      // slug not provided in payload
      if (updateMenuDto.name && updateMenuDto.name !== originalName) {
        // name changed -> regenerate slug
        menu.slug = await this.generateUniqueSlug(menu.name);
      } else {
        menu.slug = originalSlug;
      }
    }

    // if parentId changed or provided, ensure parent exists and update depth
    if ('parentId' in updateMenuDto) {
      const newParentId = updateMenuDto.parentId ?? null;
      if (newParentId) {
        const parent = await this.menuRepository.findOne({
          where: { id: newParentId },
        });
        if (!parent) throw new NotFoundException('Parent menu not found');
        menu.depth = parent.depth + 1;
      } else {
        menu.depth = 1;
        menu.parentId = null;
      }
    }

    return this.menuRepository.save(menu);
  }

  async remove(id: string): Promise<void> {
    const menu = await this.findOne(id);
    await this.menuRepository.remove(menu);
  }

  async moveMenu(id: string, newParentId: string | null): Promise<Menu> {
    const menu = await this.findOne(id);
    if (menu.parentId === newParentId) {
      throw new BadRequestException('Menu is already in this parent');
    }

    // Prevent cycles: cannot move a menu under its own descendant
    if (newParentId) {
      // walk up from newParent and ensure we don't hit `menu.id`
      let current = await this.menuRepository.findOne({
        where: { id: newParentId },
      });
      while (current) {
        if (current.id === menu.id) {
          throw new BadRequestException(
            'Cannot move menu under its own descendant',
          );
        }
        if (!current.parentId) break;
        current = await this.menuRepository.findOne({
          where: { id: current.parentId },
        });
      }
    }

    let newDepth = 1;
    if (newParentId) {
      const newParent = await this.menuRepository.findOne({
        where: { id: newParentId },
      });
      if (!newParent) throw new NotFoundException('New parent menu not found');
      newDepth = newParent.depth + 1;
    }

    const siblingsCount = await this.menuRepository.count({
      where: { parentId: this.parentWhereValue(newParentId) },
    });

    menu.parentId = newParentId || null;
    menu.depth = newDepth;
    menu.order = siblingsCount + 1;

    return this.menuRepository.save(menu);
  }

  async reorderMenu(id: string, newOrder: number): Promise<Menu[]> {
    const menu = await this.findOne(id);
    const siblings = await this.menuRepository.find({
      where: { parentId: this.parentWhereValue(menu.parentId) },
      order: { order: 'ASC' },
    });

    if (newOrder < 1 || newOrder > siblings.length) {
      throw new BadRequestException('Invalid new order');
    }

    // adjust sibling orders
    const reordered = siblings.map((sibling) => {
      if (sibling.id === menu.id) {
        sibling.order = newOrder;
      } else if (sibling.order >= newOrder && sibling.order < menu.order) {
        // a sibling that should move down (increase order)
        sibling.order += 1;
      } else if (sibling.order <= newOrder && sibling.order > menu.order) {
        // a sibling that should move up (decrease order)
        sibling.order -= 1;
      }
      return sibling;
    });

    await this.menuRepository.save(reordered);

    return this.menuRepository.find({
      where: { parentId: this.parentWhereValue(menu.parentId) },
      order: { order: 'ASC' },
    });
  }
}
