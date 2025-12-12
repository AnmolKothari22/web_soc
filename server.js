const express=require('express');
const bcrypt=require('bcrypt');
const path = require('path');
const app =express();
const jwt=require("jsonwebtoken")
const cookie=require("cookie-parser");
const {Server}=require("socket.io");
const http=require("http");
require('dotenv').config();
const server = http.createServer(app);
const io=new Server(server);
const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;

//

//
const {rand_word,validate} =require("./valid_word.js");
//io


io.on("connection",(client)=>{

  console.log("new user "+client.id+" connected");

  client.on("join-room",(room_name)=>{
      client.join(room_name);
      console.log("a local joined "+ room_name);
      io.to(room_name).emit("startgame");
  })

  client.on("create-room",(room_name)=>{
      console.log("a admin joined "+room_name)
      client.join(room_name);
  })

  client.on("won",(room_name)=>{

    client.to(room_name).emit('other_won');

  });

  client.on("selected_word",({room_name,s_word,s_word_set})=>{
   
    
    io.to(room_name).emit("selected",{s_word,s_word_set});

  })







})


//////
app.use(cookie());
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(__dirname))

passport.use(new GoogleStrategy({
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackURL: process.env.CALLBACK_URL
},
    async function (accessToken, refreshToken, profile, cb) {
        try {
            // Check if user already exists in DB
            let user = await User_google.findOne({ googleId: profile.id });
            if (!user) {
                // If not, create new user
                user = await User_google.create({
                    googleId: profile.id,
                    name: profile.displayName,
                    email: profile.emails[0].value
                });
                console.log("New Google User Created:", user.name);
            } else {
                console.log("Google User Found:", user.name);
            }
            return cb(null, user);
        } catch (err) {
            return cb(err, null);
        }
    }
));

const port=process.env.PORT;

//
const sec=process.env.SEC;
//
//auth

function gen_auth(namee){

  const payload={
    name: namee
  }

  const token=jwt.sign(payload,sec);

  return token;

}

//verify auth

async function verify_auth(req,res,next){
   const token=req.cookies.cookie_auth;
  
  if(!token){
    console.log("Token not there");
    return res.sendFile(path.join(__dirname, 'index.html'));
  }
  try {
    const re =  jwt.verify(token, sec);
    console.log("Token OK:", re);
    next();
  } 
  catch (err) {
    console.log(token);
    console.log("Token invalid:", err.message);
    res.sendFile(path.join(__dirname, 'index.html'));
  }

}





//db
const mongoose= require('mongoose');
const { type } = require('os');
const { Socket } = require('dgram');
const MONGO_URI = 'mongodb://127.0.0.1:27017/soc';

mongoose
  .connect(MONGO_URI)
  .then(()=>{console.log('Connected to MongoDB using Mongoose')})
  .catch(err => console.error('MongoDB connection error:', err));



const userschema= new mongoose.Schema({

  name: String,
  password:String

},{
  collection:"users"
});

const userschema_google= new mongoose.Schema({
  googleId: String,
  name: String,
  email:String

},{
  collection:"users_google"
});

const User=mongoose.model("User",userschema);
const User_google=mongoose.model("User_google",userschema_google);



//OAUTH ROUTES

// 1. Trigger Google Login
app.get('/auth/google',
    passport.authenticate('google', { scope: ['profile', 'email'] }));

// 2. Callback URL
app.get('/auth/google/callback',
    passport.authenticate('google', { failureRedirect: '/login', session: false }), // session: false because we use JWT
    function (req, res) {
        // Successful authentication
        const user = req.user;
        
        // Generate JWT using our unified function
        const token = gen_auth(user.name);

        // Set Cookie
        res.cookie("cookie_auth", token, { maxAge: 300000, path: "/" });
        console.log("Google Auth Token Set:", token);

        // Redirect to chooser
        res.redirect('/chooser.html');
    });


//routes

app.get("/login",(req,res)=>{
  res.sendFile(path.join(__dirname,"index.html"));
})


app.get("/sign",(req,res)=>{
  res.sendFile(path.join(__dirname,"sign-up.html"));
})


//chooser
app.get("/solo",verify_auth,(req,res)=>{
    res.json({redirect:'/solo.html'});
})

app.get("/multi",verify_auth,(req,res)=>{
    res.json({redirect:'/roomwala.html'});
})

//roomwala

app.get("/join_room",verify_auth,(req,res)=>{
    res.json({redirect:'/join-room.html'});
})

app.get("/create_room",verify_auth,(req,res)=>{
    res.json({redirect:'/create-room.html'});
})




app.get("/online-wala",verify_auth,(req,res)=>{
   res.json({redirect:'/online-wala.html'});
})


app.get("/online-wala2",verify_auth,(req,res)=>{
   res.json({redirect:'/online-wala2.html'});
})




app.post("/login",async (req,res)=>{

  const userr=await User.findOne({name:(req.body.name)});

  if(!userr){
    console.log("user not found");
    res.json({mess:'user not found'});
  }
  else{
    console.log(userr.name,userr.password);

    const val=await bcrypt.compare(req.body.password,userr.password);

    if(val){

      const tok=gen_auth(req,res);

      res.cookie("cookie_auth",tok,{maxAge:300000,path:"/"});
      console.log(tok);
      res.json({redirect:'/chooser.html'});

    }
    else{
       res.json({mess:'enter correct password'});
    }
  }


})


app.post("/sign",async (req,res)=>{

  const nam=req.body.name;
  const userr=await User.findOne({name:(req.body.name)});
  console.log("posted");
  if(userr){
    console.log("user found");
    res.json({mess:"user_found"});
  }
  else{

    const passwor=req.body.password;

    console.log(nam,passwor);

    const pass=await bcrypt.hash(passwor,11);

    User.insertOne({name:nam,password:pass});

    res.json({redirect:"index.html",mess:"ok"})
  }


})



app.get("/chooser.html",verify_auth,async (req,res)=>{

     res.sendFile(path.join(__dirname, `chooser.html`));

})



//word getter

app.get("/get_random",(req,res)=>{
  const wor=rand_word();
  console.log(wor);
  res.json({wor:wor});
 
})




server.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`);
});






