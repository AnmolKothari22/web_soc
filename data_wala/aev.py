



w_write=open("five_let.txt","a")

u=0
with open("words_alpha.txt", 'r') as file:
    
    for line in file:
        if(len(line)==6):
            mo="'"+line[0:5]+"',\n"
            w_write.write(mo)



w_write.close()
file.close()

