import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { InjectModel } from '@nestjs/mongoose';
import { IsBoolean, IsNumber, IsOptional, IsString } from 'class-validator';
import { Model, Types } from 'mongoose';
import { AuthUser, CurrentUser } from '../../common/decorators/auth.decorators';
import { Address } from '../../database/schemas';

export class CreateAddressDto {
  @IsOptional()
  @IsString()
  label?: string;

  @IsString()
  receiverName: string;

  @IsString()
  receiverPhone: string;

  @IsString()
  addressLine: string;

  @IsOptional()
  @IsString()
  area?: string;

  @IsString()
  city: string;

  @IsString()
  state: string;

  @IsString()
  pincode: string;

  @IsOptional()
  @IsNumber()
  lat?: number;

  @IsOptional()
  @IsNumber()
  lng?: number;

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}

@ApiTags('Addresses')
@ApiBearerAuth()
@Controller('addresses')
export class AddressesController {
  constructor(@InjectModel(Address.name) private readonly addressModel: Model<Address>) {}

  @Get()
  async list(@CurrentUser() user: AuthUser) {
    const items = await this.addressModel
      .find({ userId: new Types.ObjectId(user.sub) })
      .sort({ isDefault: -1, createdAt: -1 });
    return { count: items.length, items };
  }

  @Post()
  async create(@CurrentUser() user: AuthUser, @Body() dto: CreateAddressDto) {
    const userId = new Types.ObjectId(user.sub);
    if (dto.isDefault) {
      await this.addressModel.updateMany({ userId }, { $set: { isDefault: false } });
    }
    const location =
      dto.lat !== undefined && dto.lng !== undefined
        ? { type: 'Point' as const, coordinates: [dto.lng, dto.lat] as [number, number] }
        : undefined;
    const address = await this.addressModel.create({
      userId,
      label: dto.label || 'Home',
      receiverName: dto.receiverName,
      receiverPhone: dto.receiverPhone,
      addressLine: dto.addressLine,
      area: dto.area || '',
      city: dto.city,
      state: dto.state,
      pincode: dto.pincode,
      location,
      isDefault: Boolean(dto.isDefault),
    });
    return { address };
  }

  @Patch(':id/default')
  async setDefault(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    const userId = new Types.ObjectId(user.sub);
    await this.addressModel.updateMany({ userId }, { $set: { isDefault: false } });
    const address = await this.addressModel.findOneAndUpdate(
      { _id: id, userId },
      { $set: { isDefault: true } },
      { new: true },
    );
    return { address };
  }

  @Delete(':id')
  async remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    await this.addressModel.deleteOne({ _id: id, userId: new Types.ObjectId(user.sub) });
    return { deleted: true };
  }
}
