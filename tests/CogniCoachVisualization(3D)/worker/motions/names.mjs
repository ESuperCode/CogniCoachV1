import base from "./base_data.json" with { type: "json" };
console.log(Object.keys(base.motions || base.MOTIONS).join(" "));
