import { IsInt, IsOptional, IsString, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateMenuDto {
  @ApiProperty({
    description:
      'Name of the menu item. If slug is not provided, the system will generate one based on this value.',
    example: 'Dashboard',
  })
  @IsString()
  name: string;

  @ApiPropertyOptional({
    description:
      'Optional slug for the menu item. If omitted, the server will automatically generate a unique slug from the menu name.',
    example: 'dashboard',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  slug?: string;

  @ApiPropertyOptional({
    description:
      'Parent menu ID. If null or omitted, the menu item will be a root-level item.',
    example: 'bd091054-2cd0-4e39-b1fa-9ebc1b9c67a1',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  parentId?: string | null;

  @ApiPropertyOptional({
    description:
      'Depth level of the menu item. This is normally determined automatically based on the parent.',
    example: 2,
    minimum: 1,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  depth?: number;

  @ApiPropertyOptional({
    description:
      'Order position among sibling menu items. If omitted, the server will place this item at the end.',
    example: 1,
  })
  @IsOptional()
  @IsInt()
  order?: number;
}
