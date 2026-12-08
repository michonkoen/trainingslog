// Standard library: stable IDs, grouping and units. User entries live in the account payload.
const TrainingLibrary = [
['Borst','Algemeen / middenborst','Barbell Bench Press|Dumbbell Bench Press|Machine Chest Press|Push-ups'],
['Borst','Bovenborst','Incline Barbell Bench Press|Incline Dumbbell Press|Incline Machine Press'],
['Borst','Isolatie','Cable Fly|Dumbbell Fly|Pec Deck'],
['Rug','Lats','Lat Pulldown|Pull-ups|Chin-ups|Single Arm Lat Pulldown|Straight Arm Pulldown'],
['Rug','Midden- en bovenrug','Barbell Row|Seated Cable Row|Dumbbell Row|T-Bar Row|Chest Supported Row|Machine Row'],
['Rug','Onderrug','Deadlift|Back Extensions'],
['Armen','Biceps','Dumbbell Curl|Barbell Curl|Hammer Curl|Preacher Curl|Cable Curl|Incline Dumbbell Curl'],
['Armen','Triceps','Triceps Pushdown|Overhead Triceps Extension|Skull Crushers|Close Grip Bench Press|Triceps Dips'],
['Armen','Onderarmen',"Wrist Curl|Reverse Curl|Farmer's Walk"],
['Benen','Quadriceps','Barbell Squat|Hack Squat|Leg Press|Leg Extension|Bulgarian Split Squat|Lunges'],
['Benen','Hamstrings','Romanian Deadlift|Seated Leg Curl|Lying Leg Curl'],
['Benen','Billen','Hip Thrust|Glute Bridge|Cable Kickback|Hip Abduction'],
['Benen','Kuiten','Standing Calf Raise|Seated Calf Raise'],
['Benen','Adductoren','Hip Adduction'],
['Schouders','Voorste schouderkop','Overhead Press|Dumbbell Shoulder Press|Machine Shoulder Press|Front Raise'],
['Schouders','Middelste schouderkop','Dumbbell Lateral Raise|Cable Lateral Raise|Machine Lateral Raise'],
['Schouders','Achterste schouderkop','Reverse Pec Deck|Rear Delt Fly|Face Pull'],
['Schouders','Trapezius','Dumbbell Shrugs|Barbell Shrugs'],
['Buik en core','Core','Crunches|Cable Crunch|Hanging Leg Raise|Plank|Ab Wheel|Russian Twist|Pallof Press'],
['Cardio en conditie','Conditie','Hardlopen|Fietsen|Roeien|Stairmaster|Crosstrainer|Wandelen']
].flatMap(([category,subcategory,names])=>names.split('|').map(name=>({
 id:'lib:'+name.toLowerCase().replace(/[^a-z0-9]+/g,'-'),name,category,subcategory,tags:[category,subcategory],
 unit: category==='Cardio en conditie'?'distance':name==='Plank'?'time':['Push-ups','Pull-ups','Chin-ups','Back Extensions','Triceps Dips','Crunches','Hanging Leg Raise','Ab Wheel'].includes(name)?'body':'kg'
})));
if(typeof module!=='undefined')module.exports=TrainingLibrary;
