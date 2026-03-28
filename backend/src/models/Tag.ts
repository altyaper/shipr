import { DataTypes, Model, Sequelize } from "sequelize";

export class Tag extends Model {
  declare id: number;
  declare name: string;
  declare userId: number | null;
  declare createdAt: Date;
}

export function initTag(sequelize: Sequelize): typeof Tag {
  Tag.init(
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      name: {
        type: DataTypes.STRING(50),
        allowNull: false,
        unique: true,
      },
      userId: {
        type: DataTypes.INTEGER,
        allowNull: true,
        field: "user_id",
      },
    },
    {
      sequelize,
      tableName: "tags",
      underscored: true,
      timestamps: true,
      updatedAt: false,
    },
  );

  return Tag;
}
