// Generates database.rules.json. Edit here, then: node mkrules.js
const H="auth != null && root.child('hosts/'+auth.uid).exists() && root.child('hosts/'+auth.uid).val() === root.child('owner/passcode').val()";
const E="root.child('events/'+$e";
const A="auth != null";
const pub={".read":A,".write":H};
const rules={rules:{
 ".read":false,".write":false,
 owner:{passcode:{".write":`auth != null && newData.exists() && (!data.exists() || (${H}))`,".validate":"newData.isString() && newData.val().length >= 8 && newData.val().length <= 64"}},
 setup:{done:{".read":true,".write":"auth != null && newData.val() === true && root.child('owner/passcode').exists()"}},
 hosts:{$uid:{".read":"auth != null && auth.uid === $uid",
   // A guess only counts if it was first written to tries/, which is limited to 5 and then a 10-minute wait.
   ".write":`auth != null && auth.uid === $uid && (!newData.exists() || (newData.val() === newData.parent().parent().child('owner/passcode').val() && (root.child('tries/'+auth.uid+'/g').val() === newData.val() || (${H}))))`,
   ".validate":"newData.isString()"}},
 tries:{$uid:{".read":"auth != null && auth.uid === $uid",
   ".write":`auth != null && auth.uid === $uid && ((newData.exists() && newData.child('at').val() === now && ((!data.exists() && newData.child('n').val() === 1) || (now - data.child('at').val() >= 600000 && newData.child('n').val() === 1) || (data.child('n').val() < 5 && now - data.child('at').val() >= 2500 && newData.child('n').val() === data.child('n').val() + 1))) || (!newData.exists() && (${H})))`,
   ".validate":"newData.hasChildren(['g','at','n'])",g:{".validate":"newData.isString() && newData.val().length <= 64"},at:{},n:{".validate":"newData.isNumber()"},$x:{".validate":false}}},
 current:pub, index:{".read":H,".write":H},
 events:{$e:{
   ".write":H,
   meta:{".read":A},teams:{".read":A},live:{".read":A},settings:{".read":A},slides:{".read":A},media:{".read":A},timeline:{".read":A},ledger:{".read":A},
   words:{".read":H},turns:{".read":H},requests:{".read":H,$uid:{".write":`auth != null && auth.uid === $uid && (!newData.exists() || ${E}+'/meta').exists())`,".validate":"newData.hasChildren(['team','at']) && newData.child('team').isString() && newData.child('team').val().length < 40 && newData.child('at').val() === now",team:{},at:{},$x:{".validate":false}}},
   presence:{".read":H,$uid:{".read":"auth != null && auth.uid === $uid",".write":`auth != null && auth.uid === $uid && (!newData.exists() || ${E}+'/meta').exists())`,".validate":"newData.hasChildren(['on','at'])",
      on:{".validate":"newData.isBoolean()"},at:{".validate":"newData.isNumber()"},role:{".validate":"newData.isString() && newData.val().length < 12"},$x:{".validate":false}}},
   // A phone can only change teams if it gives up its old team in the same write, and not after buzzing on an open question.
   devices:{$uid:{".read":"auth != null && (auth.uid === $uid)",".write":`auth != null && auth.uid === $uid && (!newData.exists() || ${E}+'/meta').exists()) && (!data.exists() || newData.child('team').val() === data.child('team').val() || (newData.parent().parent().child('claims/'+data.child('team').val()+'/uid').val() !== auth.uid && (${E}+'/live/open').val() !== true || ${E}+'/buzz/'+${E}+'/live/round').val()+'/'+data.child('team').val()+'/d').val() !== auth.uid)))`,team:{".validate":"newData.isString() && newData.val().length < 40"},$x:{".validate":false}}},
   claims:{".read":A,$t:{
      ".write":`auth != null && ((!newData.exists() && data.child('uid').val() === auth.uid) || (newData.exists() && newData.child('uid').val() === auth.uid && newData.parent().parent().child('devices/'+auth.uid+'/team').val() === $t && ${E}+'/teams/'+$t).exists() && ${E}+'/teams/'+$t+'/on').val() !== false && (!data.exists() || data.child('uid').val() === auth.uid)))`,
      ".validate":"newData.hasChildren(['uid','at'])",uid:{".validate":"newData.isString()"},at:{".validate":"newData.isNumber()"},$x:{".validate":false}}},
   buzz:{".read":A,$r:{$t:{
      ".write":`auth != null && !data.exists() && newData.exists() && ${E}+'/live/open').val() === true && ${E}+'/live/round').val() === $r && ${E}+'/claims/'+$t+'/uid').val() === auth.uid && ${E}+'/teams/'+$t+'/on').val() !== false && ${E}+'/teams/'+$t+'/buzz').val() !== false`,
      ".validate":`newData.hasChildren(['t','d']) && ((newData.child('t').val() === now && newData.child('d').val() === auth.uid) || (${H}))`,
      t:{".validate":"newData.isNumber()"},d:{".validate":"newData.isString()"},
      o:{".validate":H},$x:{".validate":false}}}}
 }}}};
require('fs').writeFileSync('database.rules.json',JSON.stringify(rules,null,1));
