import sequelize from "../config/database";
import { Check, initCheck } from "./Check";
import { CheckRun, initCheckRun } from "./CheckRun";
import { Tag, initTag } from "./Tag";
import { CheckTag, initCheckTag } from "./CheckTag";
import { AlertChannel, initAlertChannel } from "./AlertChannel";
import { EnvironmentVariable, initEnvironmentVariable } from "./EnvironmentVariable";
import { TestErrorGroup, initTestErrorGroup } from "./TestErrorGroup";

initCheck(sequelize);
initCheckRun(sequelize);
initTag(sequelize);
initCheckTag(sequelize);
initAlertChannel(sequelize);
initEnvironmentVariable(sequelize);
initTestErrorGroup(sequelize);

Check.hasMany(CheckRun, { foreignKey: "check_hash_id", sourceKey: "hashId" });
CheckRun.belongsTo(Check, { foreignKey: "check_hash_id", targetKey: "hashId" });

Check.hasMany(TestErrorGroup, { foreignKey: "check_hash_id", sourceKey: "hashId" });
TestErrorGroup.belongsTo(Check, { foreignKey: "check_hash_id", targetKey: "hashId" });

Check.belongsToMany(Tag, { through: CheckTag, foreignKey: "checkId", otherKey: "tagId", as: "tags" });
Tag.belongsToMany(Check, { through: CheckTag, foreignKey: "tagId", otherKey: "checkId", as: "checks" });

export { Check, CheckRun, Tag, CheckTag, AlertChannel, EnvironmentVariable, TestErrorGroup };
