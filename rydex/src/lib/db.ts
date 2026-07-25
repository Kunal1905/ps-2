import mongoose from "mongoose";

// Side-effect imports: guarantee every model is registered with this
// mongoose instance before any route calls .populate(), regardless of
// which specific model files that route happens to import itself.
import "@/models/user.model";
import "@/models/booking.model";
import "@/models/vehicle.model";
import "@/models/vehicleDocument.model";
import "@/models/chatMessage.model";
import "@/models/partnerBank.model";

const mongodbUrl=process.env.MONGODB_URL

if(!mongodbUrl){
 throw new Error("db error")
}



let cached=global.mongoose
if(!cached){
    cached=global.mongoose={conn:null,promise:null}
}

const connectDb=async ()=>{
    if(cached.conn){
       
        return cached.conn
    }

    if(!cached.promise){
      
        cached.promise=mongoose.connect(mongodbUrl).then((conn)=>conn.connection)
    }
    try {
        const conn=await cached.promise
        return conn
    } catch (error) {
        console.log(error)
    }

}

export default connectDb