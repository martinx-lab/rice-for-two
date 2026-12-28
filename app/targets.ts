export type Body={sex:string,age:number,height:number,weight:number,activity:number,goal:number}
// Health Canada, adult EER. Each row is intercept, age (y), height (cm), weight (kg).
const equations={
 m:[[753.07,-10.83,6.50,14.10],[581.47,-10.83,8.30,14.94],[1004.82,-10.83,6.52,15.91],[-517.88,-10.83,15.61,19.11]],
 f:[[584.90,-7.01,5.72,11.71],[575.77,-7.01,6.60,12.14],[710.25,-7.01,6.54,12.34],[511.83,-7.01,9.07,12.56]]
}
export function suggest({sex,age,height,weight,activity,goal}:Body){
 if(!sex||!age||!height||!weight||activity<0)return {error:"填好性别、年龄、身高、体重和日常活动量后查看建议。"}
 if(!Number.isInteger(age)||age<19||age>64)return {error:"当前估算仅适用于 19–64 岁的一般健康成人。"}
 if(!Number.isFinite(height)||height<120||height>230||!Number.isFinite(weight)||weight<30||weight>250)
  return {error:"请核对输入，身高用厘米、体重用公斤。"}
 const bmi=weight/(height/100)**2
 if(bmi<18.5||bmi>=35)return {error:"当前体重身高比超出简易估算范围，建议咨询营养师后手动设置。"}
 const [base,a,h,w]=equations[sex==='m'?'m':'f'][activity]
 const maintenance=Math.round((base+a*age+h*height+w*weight)/10)*10
 const cut=goal===1&&bmi>=24
 const k=maintenance-(cut?Math.min(300,Math.round(maintenance/100)*10):0)
 const high=goal===2||cut
 const p=Math.round(k*(high?.2:.15)/4),f=Math.round(k*.3/9),c=Math.round((k-p*4-f*9)/4)
 const why=goal===1?(cut?'在维持量基础上减少约 10%，最多减 300 千卡。':'BMI 低于 24，本工具只给出维持量，不自动减热量。'):goal===2?'按维持热量估算，提高蛋白质占比。':'按维持当前体重估算。'
 return {values:{k,p,c,f},maintenance,why:why+'蛋白质、碳水、脂肪约占 '+(high?'20%、50%、30%。':'15%、55%、30%。')}
}
