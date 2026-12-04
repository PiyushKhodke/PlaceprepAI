const { Googlegenai } = require('@google/genai')
const {z} = require("zod")
const { zodToJsonSchema } = require("zod-to-json-schema")

const ai = new Googlegenai({
    apiKey : process.env.GOOGLE_GENAI_API_KEY
})

const interviewReportSchema = z.object({
    matchScore : z.number().describe("A score between 0  to 100 that indicates how well the candidate's profile is matched to the Job describe provided."),
    technicalQuestions : z.array(z.object({
        question : z.string().describe("The Technical question asked in the interview"),
        intention : z.string().describe("The intention of interviewer behind asking this question"),
        answer : z.string().describe("How to answer this question, what points to cover and what approach to take, etc.")
    })).describe("Technical questions that can be asked in the interview along with their intention and how to answer them"),
    behaivioralQuestions : z.array(z.object({
        question : z.string().describe("The Behaivioral question asked in the interview"),
        intention : z.string().describe("The intention of interviewer behind asking this question"),
        answer : z.string().describe("How to answer this question, what points to cover and what approach to take, etc.")
    })).describe("Behaivioral questions that can be asked in the interview along with their intention and how to answer them"),
    skillgaps : z.array(z.object({
        skill : z.string().describe("The skill which the candidate is lacking"),
        severity : z.enum(["Low", "Medium", "High"]).describe("The severity of the skill which is lacking behind"),
    })).describe("List of skill gaps in the candidate profile along with their severity"),
    preparationPlan : z.array(z.object({
        day : z.number().describe("The day number in the preparation plan, sarting from 1"),
        focus : z.string().describe("The main focus on the day of the preparation plan, eg. day 1 focus on frontend concepts"),
        tasks : z.array().describe("List of tasks to be done on this day")
    })).describe("A day wise preparation plan for the candidate to follow in order")
})


async function generateInterviewReport(resume, selfdescribe, jobdescribe){

    const prompt = `Generate an interview report for a candidate with the following details:
                    Resume : ${resume}
                    Self describe : ${selfdescribe}
                    Job describe : ${jobdescribe}                
    `

    const response = await ai.models.generateContent({
        model : "gemini-2.5-flash",
        contents : prompt,
        config : {
            responseMimeType : "application/json",
            responseSchema : zodToJsonSchema(interviewReportSchema)
        }
    })

    console.log(JSON.parse(response.text))
}

module.exports = generateInterviewRepo rt