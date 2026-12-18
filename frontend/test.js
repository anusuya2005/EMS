let name = "anu";
console.log (name)
const one = []
console.log(one)
one.push(1)
console.log(one)
let obj = {
    "name":"anu"
}
console.log(obj)
obj.name="anusuya"
console.log(obj)
one.unshift(obj)
console.log(one)
console.log(Object.keys(one[0]))
console.log(obj.name)
console.log(one[0].name)

const employees = [
    { id: 1, name: "Anu", salary: 20000 },
    { id: 2, name: "Priya", salary: 30000 },
    { id: 3, name: "Ram", salary: 15000 },
    { id: 4, name: "John", salary: 40000 }
];

console.log(employees)
employees.forEach(emp) =>
{
    console.log(emp.name)
}
