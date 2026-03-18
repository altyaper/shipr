import { DataTypes, Model, Sequelize } from "sequelize";

export class CheckTag extends Model {
  declare checkId: number;
  declare tagId: number;
  declare createdAt: Date;
}

export function initCheckTag(sequelize: Sequelize): typeof CheckTag {
  CheckTag.init(
    {
      checkId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true,
        field: "check_id",
      },
      tagId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true,
        field: "tag_id",
      },
    },
    {
      sequelize,
      tableName: "check_tags",
      underscored: true,
      timestamps: true,
      updatedAt: false,
    },
  );

  return CheckTag;
}
