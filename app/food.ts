export type Food={name:string,unit:string,k:number,p:number,c:number,f:number,q:number}
export type Meal={id:string,day:string,person:number,slot:number,foods:Food[]}
export type Profile={name:string,k:number,p:number,c?:number,f?:number}
export type ExerciseItem={name:string,minutes:number,k:number}
export type ExerciseRecord={id:string,day:string,person:number,items:ExerciseItem[]}
export type Diary={me:number,paired:boolean,ai:boolean,ready:boolean,profiles:Profile[],records:Meal[],exercises?:ExerciseRecord[],admin?:boolean,legacy?:boolean,partnerAssigned?:boolean}
export const groups=['食堂','外卖','主食','饮品','加餐']
const list=[
`宫保鸡丁 小份150g 295 21 14 17
番茄炒蛋 小份150g 175 9 10 11
青椒肉丝 小份150g 235 16 9 15
土豆烧牛肉 小份180g 262 19 15 14
鱼香肉丝 小份150g 276 15 18 16
红烧鸡腿 1只去骨120g 249 24 9 13
卤牛肉 100g 180 27 2 7
鸡胸肉 熟重100g 165 31 0 3.6
清蒸鱼 鱼肉100g 140 21 1 6
红烧肉 小份100g 414 12 6 38
回锅肉 小份120g 365 15 9 30
麻婆豆腐 小份150g 190 12 9 12
家常豆腐 小份150g 207 13 11 12
炒青菜 小份150g 95 3 5 7
蒜蓉西兰花 小份150g 110 5 9 6
清炒土豆丝 小份150g 171 3 24 7
干煸豆角 小份150g 197 6 14 13
紫菜蛋花汤 1碗250ml 65 5 4 3
煎蛋 1个 105 7 1 8
水煮蛋 1个50g 73 6.6 1 4.8`,
`黄焖鸡米饭 含饭1份 765 38 88 29
鸡腿饭 含饭1份 680 34 82 24
牛肉盖饭 含饭1份 726 32 91 26
番茄鸡蛋盖饭 含饭1份 603 22 86 19
鱼香肉丝盖饭 含饭1份 750 26 103 26
照烧鸡排饭 含饭1份 780 36 96 28
猪脚饭 含饭1份 864 35 91 40
鸡胸肉轻食 含杂粮饭1份 460 36 52 12
鸡肉沙拉 不含酱1份 240 30 12 8
麻辣烫 荤素混合1碗 630 30 60 30
牛肉面 1碗 598 26 83 18
酸辣粉 1碗 540 10 80 20
螺蛳粉 1碗 725 16 102 28
炒河粉 1盒 719 21 98 27
蛋炒饭 1盒 675 19 98 23
鸡肉汉堡 1个 510 23 46 26
炸鸡翅 2个 236 16 7 16
薯条 1中包 315 4 41 15
沙拉酱 1包25g 120 0 3 12
辣椒油 1勺10g 90 0 0 10
卤蛋 1个 80 7 2 5`,
`米饭 熟重1碗150g 174 3.9 38.9 0.5
杂粮饭 熟重1碗150g 180 4.5 37 1.5
红薯 1个150g 130 2 30 0.3
玉米 1根可食150g 165 6 30 2.5
馒头 1个100g 223 7 47 1
肉包 1个100g 225 9 30 7.7
菜包 1个100g 180 6 32 3
粥 1碗250g 115 2.8 24 0.8
全麦面包 1片35g 88 4 15 1.3
燕麦片 干重40g 152 5.5 26 3
水饺 10个200g 450 19 56 17
煎饼果子 1套 540 18 63 24`,
`纯牛奶 1盒250ml 155 8 12 8.5
无糖豆浆 1杯300ml 93 9 4 4.5
酸奶 1杯150g 135 5 19 4.3
美式咖啡 1杯无糖 5 0 1 0
拿铁 1杯无糖 156 8 13 8
珍珠奶茶 中杯500ml 410 5 66 14
水果茶 中杯500ml 185 0 46 0
可乐 1罐330ml 139 0 35 0
蛋白粉 1勺30g 120 24 3 1.3`,
`香蕉 1根可食100g 93 1.4 22 0.2
苹果 1个可食180g 95 0.5 24 0.3
橙子 1个可食150g 72 1.3 17 0.3
坚果 1袋25g 153 5 4 13
鸡蛋 1个50g 73 6.6 1 4.8
火腿肠 1根50g 106 7 6 6
豆干 1袋50g 94 9 3 5
饼干 1包40g 196 3 28 8
食用油 1茶匙5g 45 0 0 5`]
export const library:Food[][]=list.map(rows=>rows.split('\n').map(row=>{
 const [name,unit,k,p,c,f]=row.split(' ')
 return {name,unit,k:+k,p:+p,c:+c,f:+f,q:1}
}))
export function sum(foods:Food[]){
 return foods.reduce((a,i)=>({k:a.k+i.k*i.q,p:a.p+i.p*i.q,c:a.c+i.c*i.q,f:a.f+i.f*i.q}),{k:0,p:0,c:0,f:0})
}
export const one=(x:number)=>Math.round(x*10)/10
export function today(){
 const now=new Date()
 return new Date(+now-now.getTimezoneOffset()*60000).toISOString().slice(0,10)
}
export const shift=(day:string,n:number)=>new Date(Date.parse(day)+n*86400000).toISOString().slice(0,10)
